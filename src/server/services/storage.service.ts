import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
   MAX_UPLOAD_FILE_BYTES,
  type AllowedUploadMime,
} from '../../shared/constants.js';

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
    throw new Error('A imagem excede o tamanho máximo permitido de 5 MB.');
  }

  const detected = detectSafeImageMime(buffer);
  if (!detected) {
    throw new Error(
      'Formato de arquivo não permitido. Envie apenas imagens reais nos formatos JPEG, PNG ou WebP.'
    );
  }

  const storedFilename = `${randomUUID()}${detected.ext}`;
  const targetDir = destination === 'private_quote' ? PRIVATE_QUOTES_DIR : PUBLIC_UPLOADS_DIR;
  await fs.mkdir(targetDir, { recursive: true });

  const fullPath = path.resolve(targetDir, storedFilename);
  if (!fullPath.startsWith(targetDir + path.sep)) {
    throw new Error('Caminho de armazenamento inválido.');
  }

  await fs.writeFile(fullPath, buffer);

  return {
    originalFilename: sanitizeOriginalFilename(originalName),
    storedFilename,
    mimeType: detected.mime,
    sizeBytes: buffer.length,
    publicUrlPath: destination === 'public_media' ? `/uploads/${storedFilename}` : undefined,
  };
}

export async function readPrivateQuoteAttachment(storedFilename: string): Promise<Buffer | null> {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(storedFilename)) {
    return null;
  }
  const fullPath = path.resolve(PRIVATE_QUOTES_DIR, storedFilename);
  if (!fullPath.startsWith(PRIVATE_QUOTES_DIR + path.sep)) {
    return null;
  }
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}
