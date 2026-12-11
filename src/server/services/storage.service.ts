import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { mediaBlobs } from '../../db/schema.js';
import { MAX_UPLOAD_FILE_BYTES, type AllowedUploadMime } from '../../shared/constants.js';

export interface ValidatedUploadFile {
  readonly originalFilename: string;
  readonly storedFilename: string;
  readonly mimeType: AllowedUploadMime;
  readonly sizeBytes: number;
  readonly publicUrlPath?: string;
}

const PRIVATE_QUOTES_DIR = process.env.VERCEL
  ? '/tmp/cromoforte-uploads/quotes'
  : path.resolve(process.cwd(), 'storage/uploads/quotes');
const PUBLIC_UPLOADS_DIR = process.env.VERCEL
  ? '/tmp/cromoforte-uploads/public'
  : path.resolve(process.cwd(), 'public/uploads');

const SAFE_FILENAME_RE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/i;

/**
 * Inspeciona os magic bytes reais do buffer binario para impedir upload
 * de SVG, HTML ou executaveis disfarcados com extensao de imagem.
 */
export function detectSafeImageMime(buffer: Buffer): {
  mime: AllowedUploadMime;
  ext: '.jpg' | '.png' | '.webp';
} | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }

  return null;
}

/**
 * Remove segmentos EXIF, XMP, IPTC e comentarios (APP1..APP15, COM) de buffers JPEG
 * sem alterar os dados da imagem, evitando vazamento de GPS e metadados do aparelho.
 */
function stripJpegMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return buffer;
  }

  const out: Buffer[] = [buffer.subarray(0, 2)];
  let offset = 2;

  while (offset + 1 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      return buffer;
    }

    // Pula bytes de preenchimento 0xFF
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buffer.length) break;

    const marker = buffer[offset] ?? 0;
    offset += 1;

    // SOS (Start of Scan): copia o restante do fluxo comprimido integralmente
    if (marker === 0xda) {
      out.push(buffer.subarray(offset - 2));
      return Buffer.concat(out);
    }

    // EOI ou marcadores standalone (RST0..RST7, TEM)
    if (marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(Buffer.from([0xff, marker]));
      if (marker === 0xd9) return Buffer.concat(out);
      continue;
    }

    if (offset + 2 > buffer.length) {
      return buffer;
    }

    const segLength = buffer.readUInt16BE(offset);
    if (segLength < 2 || offset + segLength > buffer.length) {
      return buffer;
    }

    // Remove APP1..APP15 (0xE1..0xEF: EXIF/XMP/IPTC/ICC) e COM (0xFE)
    const isMetadataSegment = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isMetadataSegment) {
      out.push(Buffer.from([0xff, marker]));
      out.push(buffer.subarray(offset, offset + segLength));
    }

    offset += segLength;
  }

  return Buffer.concat(out);
}

/**
 * Remove chunks auxiliares de metadados (eXIf, tEXt, iTXt, zTXt, tIME) de PNGs.
 */
function stripPngMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 8) return buffer;
  const strippedTypes = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  const out: Buffer[] = [buffer.subarray(0, 8)];
  let offset = 8;

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const totalChunkSize = 12 + length;
    if (offset + totalChunkSize > buffer.length) {
      return buffer;
    }

    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    if (!strippedTypes.has(type)) {
      out.push(buffer.subarray(offset, offset + totalChunkSize));
    }

    offset += totalChunkSize;
    if (type === 'IEND') break;
  }

  return Buffer.concat(out);
}

/**
 * Remove chunks EXIF e XMP de containers WebP (RIFF), atualizando flags VP8X e tamanho RIFF.
 */
function stripWebpMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 12) return buffer;
  const chunks: Buffer[] = [];
  let offset = 12;
  let removedAny = false;

  while (offset + 8 <= buffer.length) {
    const fourcc = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalSize = 8 + paddedSize;

    if (offset + 8 + chunkSize > buffer.length) {
      return buffer;
    }

    const end = Math.min(buffer.length, offset + totalSize);
    if (fourcc === 'EXIF' || fourcc === 'XMP ') {
      removedAny = true;
    } else if (fourcc === 'VP8X' && chunkSize >= 4) {
      const vp8xCopy = Buffer.from(buffer.subarray(offset, end));
      // Limpa bits de EXIF (0x08) e XMP (0x04) no byte de flags do VP8X (offset + 8)
      vp8xCopy[8] = (vp8xCopy[8] ?? 0) & ~0x0c;
      chunks.push(vp8xCopy);
    } else {
      chunks.push(buffer.subarray(offset, end));
    }

    offset += totalSize;
  }

  if (!removedAny) return buffer;

  const payload = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(4 + payload.length, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, payload]);
}

export function stripImageMetadata(buffer: Buffer, mime: AllowedUploadMime): Buffer {
  try {
    if (mime === 'image/jpeg') return stripJpegMetadata(buffer);
    if (mime === 'image/png') return stripPngMetadata(buffer);
    if (mime === 'image/webp') return stripWebpMetadata(buffer);
  } catch {
    // Em caso de estrutura inesperada, preserva o buffer ja validado por magic bytes
  }
  return buffer;
}

function sanitizeOriginalFilename(name: string): string {
  const base = path.basename(name || 'imagem').replace(/[^\w.\- ]+/g, '_');
  return base.slice(0, 120) || 'imagem';
}

export async function saveValidatedImage(
  buffer: Buffer,
  originalName: string,
  destination: 'private_quote' | 'public_media'
): Promise<ValidatedUploadFile> {
  if (buffer.length === 0) {
    throw new Error('Arquivo de imagem vazio.');
  }
  if (buffer.length > MAX_UPLOAD_FILE_BYTES) {
    throw new Error('A imagem excede o tamanho máximo permitido de 4 MB.');
  }

  const detected = detectSafeImageMime(buffer);
  if (!detected) {
    throw new Error(
      'Formato de arquivo não permitido. Envie apenas imagens reais nos formatos JPEG, PNG ou WebP.'
    );
  }

  const sanitizedBuffer = stripImageMetadata(buffer, detected.mime);
  const storedFilename = `${randomUUID()}${detected.ext}`;
  const visibility = destination === 'private_quote' ? 'private_quote' : 'public';

  // 1. Persistencia primaria no banco LibSQL/Turso (sobrevive a cold starts na Vercel)
  await db.insert(mediaBlobs).values({
    storedFilename,
    visibility,
    mimeType: detected.mime,
    sizeBytes: sanitizedBuffer.length,
    dataBase64: sanitizedBuffer.toString('base64'),
    createdAt: new Date().toISOString(),
  });

  // 2. Cache secundario em disco local (acelera leitura na mesma instancia)
  try {
    const targetDir = destination === 'private_quote' ? PRIVATE_QUOTES_DIR : PUBLIC_UPLOADS_DIR;
    await fs.mkdir(targetDir, { recursive: true });
    const fullPath = path.resolve(targetDir, storedFilename);
    if (fullPath.startsWith(targetDir + path.sep)) {
      await fs.writeFile(fullPath, sanitizedBuffer);
    }
  } catch {
    // Ignora falha de cache em filesystem read-only; o registro primario ja esta no banco
  }

  return {
    originalFilename: sanitizeOriginalFilename(originalName),
    storedFilename,
    mimeType: detected.mime,
    sizeBytes: sanitizedBuffer.length,
    publicUrlPath: destination === 'public_media' ? `/media/${storedFilename}` : undefined,
  };
}

export async function deleteStoredMedia(
  storedFilename: string,
  destination: 'private_quote' | 'public_media'
): Promise<void> {
  if (!SAFE_FILENAME_RE.test(storedFilename)) return;

  try {
    await db.delete(mediaBlobs).where(eq(mediaBlobs.storedFilename, storedFilename));
  } catch {
    // Melhor esforco no rollback
  }

  try {
    const targetDir = destination === 'private_quote' ? PRIVATE_QUOTES_DIR : PUBLIC_UPLOADS_DIR;
    const fullPath = path.resolve(targetDir, storedFilename);
    if (fullPath.startsWith(targetDir + path.sep)) {
      await fs.unlink(fullPath);
    }
  } catch {
    // Arquivo pode nao existir em disco
  }
}

export async function readPublicMediaBlob(
  storedFilename: string
): Promise<{ bytes: Buffer; mimeType: string } | null> {
  if (!SAFE_FILENAME_RE.test(storedFilename)) {
    return null;
  }

  const ext = path.extname(storedFilename).toLowerCase();
  const fallbackMime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

  // Tenta cache em disco primeiro
  const fullPath = path.resolve(PUBLIC_UPLOADS_DIR, storedFilename);
  if (fullPath.startsWith(PUBLIC_UPLOADS_DIR + path.sep)) {
    try {
      const diskBytes = await fs.readFile(fullPath);
      return { bytes: diskBytes, mimeType: fallbackMime };
    } catch {
      // Fallback para banco
    }
  }

  const [row] = await db
    .select()
    .from(mediaBlobs)
    .where(
      and(eq(mediaBlobs.storedFilename, storedFilename), eq(mediaBlobs.visibility, 'public'))
    )
    .limit(1);

  if (!row) return null;
  const bytes = Buffer.from(row.dataBase64, 'base64');

  // Repovoa cache em disco de forma assincrona
  if (fullPath.startsWith(PUBLIC_UPLOADS_DIR + path.sep)) {
    void fs
      .mkdir(PUBLIC_UPLOADS_DIR, { recursive: true })
      .then(() => fs.writeFile(fullPath, bytes))
      .catch(() => undefined);
  }

  return { bytes, mimeType: row.mimeType };
}

export async function readPrivateQuoteAttachment(storedFilename: string): Promise<Buffer | null> {
  if (!SAFE_FILENAME_RE.test(storedFilename)) {
    return null;
  }

  const fullPath = path.resolve(PRIVATE_QUOTES_DIR, storedFilename);
  if (fullPath.startsWith(PRIVATE_QUOTES_DIR + path.sep)) {
    try {
      return await fs.readFile(fullPath);
    } catch {
      // Fallback para banco LibSQL/Turso
    }
  }

  const [row] = await db
    .select()
    .from(mediaBlobs)
    .where(
      and(
        eq(mediaBlobs.storedFilename, storedFilename),
        eq(mediaBlobs.visibility, 'private_quote')
      )
    )
    .limit(1);

  if (!row) return null;
  const bytes = Buffer.from(row.dataBase64, 'base64');

  if (fullPath.startsWith(PRIVATE_QUOTES_DIR + path.sep)) {
    void fs
      .mkdir(PRIVATE_QUOTES_DIR, { recursive: true })
      .then(() => fs.writeFile(fullPath, bytes))
      .catch(() => undefined);
  }

  return bytes;
}
