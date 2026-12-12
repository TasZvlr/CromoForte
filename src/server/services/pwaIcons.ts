import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    const byte = buf[i] ?? 0;
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

interface DecodedRgbaImage {
  width: number;
  height: number;
  rgba: Uint8Array;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngRgba(buffer: Buffer): DecodedRgbaImage | null {
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return null;
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts: Buffer[] = [];
  let offset = 8;

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) return null;

    if (type === 'IHDR' && length >= 13) {
      width = buffer.readUInt32BE(dataStart);
      height = buffer.readUInt32BE(dataStart + 4);
      bitDepth = buffer[dataStart + 8] ?? 0;
      colorType = buffer[dataStart + 9] ?? 0;
    } else if (type === 'IDAT') {
      idatParts.push(buffer.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    return null;
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatParts));
  if (inflated.length < height * (stride + 1)) return null;

  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (stride + 1)] ?? 0;
    const srcRow = y * (stride + 1) + 1;
    const dstRow = y * stride;

    for (let x = 0; x < stride; x += 1) {
      const raw = inflated[srcRow + x] ?? 0;
      const a = x >= bpp ? (recon[dstRow + x - bpp] ?? 0) : 0;
      const b = y > 0 ? (recon[dstRow - stride + x] ?? 0) : 0;
      const c = x >= bpp && y > 0 ? (recon[dstRow - stride + x - bpp] ?? 0) : 0;

      let val = raw;
      if (filter === 1) val = (raw + a) & 0xff;
      else if (filter === 2) val = (raw + b) & 0xff;
      else if (filter === 3) val = (raw + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (raw + paethPredictor(a, b, c)) & 0xff;

      recon[dstRow + x] = val;
    }
  }

  if (bpp === 4) {
    return { width, height, rgba: recon };
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
    rgba[j] = recon[i] ?? 0;
    rgba[j + 1] = recon[i + 1] ?? 0;
    rgba[j + 2] = recon[i + 2] ?? 0;
    rgba[j + 3] = 255;
  }
  return { width, height, rgba };
}

function encodePngRgba(width: number, height: number, rgba: Uint8Array): Buffer {
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    const dstRow = y * (width * 4 + 1);
    raw[dstRow] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), dstRow + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function resizeRgbaBilinear(
  src: DecodedRgbaImage,
  targetSize: number,
  maskable: boolean
): Uint8Array {
  const out = new Uint8Array(targetSize * targetSize * 4);
  const innerSize = maskable ? Math.round(targetSize * 0.78) : targetSize;
  const offset = Math.floor((targetSize - innerSize) / 2);

  // Fundo grafite escuro alinhado a identidade oficial da Cromoforte (#16191e)
  for (let i = 0; i < out.length; i += 4) {
    out[i] = 22;
    out[i + 1] = 25;
    out[i + 2] = 30;
    out[i + 3] = 255;
  }

  for (let y = 0; y < innerSize; y += 1) {
    const sy = ((y + 0.5) * src.height) / innerSize - 0.5;
    const y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(src.height - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, sy - y0));

    for (let x = 0; x < innerSize; x += 1) {
      const sx = ((x + 0.5) * src.width) / innerSize - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(src.width - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, sx - x0));

      const i00 = (y0 * src.width + x0) * 4;
      const i10 = (y0 * src.width + x1) * 4;
      const i01 = (y1 * src.width + x0) * 4;
      const i11 = (y1 * src.width + x1) * 4;
      const dst = ((y + offset) * targetSize + (x + offset)) * 4;

      for (let c = 0; c < 4; c += 1) {
        const top = (src.rgba[i00 + c] ?? 0) * (1 - fx) + (src.rgba[i10 + c] ?? 0) * fx;
        const bot = (src.rgba[i01 + c] ?? 0) * (1 - fx) + (src.rgba[i11 + c] ?? 0) * fx;
        out[dst + c] = Math.round(top * (1 - fy) + bot * fy);
      }
    }
  }

  return out;
}

async function isValidPngFile(filePath: string): Promise<boolean> {
  try {
    const handle = await fs.open(filePath, 'r');
    try {
      const header = Buffer.alloc(8);
      const { bytesRead } = await handle.read(header, 0, 8, 0);
      return bytesRead === 8 && header.equals(PNG_SIGNATURE);
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}

/**
 * Garante que os icones PWA oficiais da Cromoforte existam em public/icons/.
 * Os PNGs oficiais derivados de public/images/logo-cromoforte.jpg sao versionados
 * e preservados no build; se algum variante estiver ausente, deriva automaticamente
 * a partir de icon-512.png sem dependencias nativas (compativel com Windows, Linux e Vercel).
 */
export async function ensurePwaIconsGenerated(): Promise<void> {
  const iconsDir = path.resolve(process.cwd(), 'public/icons');
  const targets: Array<{ name: string; size: number; maskable: boolean }> = [
    { name: 'icon-192.png', size: 192, maskable: false },
    { name: 'icon-512.png', size: 512, maskable: false },
    { name: 'icon-maskable-512.png', size: 512, maskable: true },
  ];

  try {
    const missing: Array<{ name: string; size: number; maskable: boolean }> = [];
    for (const target of targets) {
      const ok = await isValidPngFile(path.join(iconsDir, target.name));
      if (!ok) {
        missing.push(target);
      }
    }

    if (missing.length === 0) {
      return;
    }

    if (process.env.VERCEL) {
      return;
    }

    await fs.mkdir(iconsDir, { recursive: true });
    const masterPath = path.join(iconsDir, 'icon-512.png');
    if (!(await isValidPngFile(masterPath))) {
      console.warn(
        '[Cromoforte PWA] icon-512.png oficial ausente em public/icons/. Regenere os icones a partir da logo oficial.'
      );
      return;
    }

    const masterBuffer = await fs.readFile(masterPath);
    const decoded = decodePngRgba(masterBuffer);
    if (!decoded) {
      console.warn('[Cromoforte PWA] Não foi possível decodificar icon-512.png para derivação.');
      return;
    }

    for (const target of missing) {
      if (target.name === 'icon-512.png') continue;
      const resized = resizeRgbaBilinear(decoded, target.size, target.maskable);
      const pngBuffer = encodePngRgba(target.size, target.size, resized);
      await fs.writeFile(path.join(iconsDir, target.name), pngBuffer);
    }
  } catch (err) {
    if (process.env.VERCEL) {
      return;
    }
    throw err;
  }
}
