import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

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

function renderCromoforteIconPng(size: number, maskable: boolean): Buffer {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const half = size / 2;
  const scale = maskable ? 0.76 : 0.9;
  const outerRingR = half * 0.68 * scale;
  const outerRingThick = half * 0.08 * scale;
  const cRadius = half * 0.41 * scale;
  const cThick = half * 0.145 * scale;
  const cornerR = maskable ? 0 : size * 0.2;

  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (size * 4 + 1);
    raw[rowOffset] = 0; // Filter None

    for (let x = 0; x < size; x += 1) {
      const px = rowOffset + 1 + x * 4;
      const dx = x + 0.5 - half;
      const dy = y + 0.5 - half;
      const dist = Math.hypot(dx, dy);

      // Rounded rect alpha
      let alpha = 255;
      if (!maskable) {
        const qx = Math.abs(dx) - (half - cornerR);
        const qy = Math.abs(dy) - (half - cornerR);
        const rDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - cornerR;
        if (rDist > 0.7) {
          alpha = 0;
        } else if (rDist > -0.7) {
          alpha = Math.round(((0.7 - rDist) / 1.4) * 255);
        }
      }

      if (alpha === 0) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Fundo industrial #0b1121 -> #0f172a
      let r = 13;
      let g = 20;
      let b = 38;

      // Anel metalico prateado
      const ringDiff = Math.abs(dist - outerRingR) - outerRingThick / 2;
      if (ringDiff < 0.8) {
        const t = Math.max(0, Math.min(1, 0.8 - ringDiff));
        const shade = dy < 0 ? 232 : 165;
        r = Math.round(r * (1 - t) + shade * t);
        g = Math.round(g * (1 - t) + (shade + 6) * t);
        b = Math.round(b * (1 - t) + (shade + 18) * t);
      }

      // Letra 'C' azul ciano #0ea5e9 (abertura a direita: -42 a +42 graus)
      const angle = Math.atan2(dy, dx);
      const isGap = Math.abs(angle) < 0.72;
      const cDiff = Math.abs(dist - cRadius) - cThick / 2;
      if (!isGap && cDiff < 0.8) {
        const t = Math.max(0, Math.min(1, 0.8 - cDiff));
        r = Math.round(r * (1 - t) + 14 * t);
        g = Math.round(g * (1 - t) + 165 * t);
        b = Math.round(b * (1 - t) + 233 * t);
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = alpha;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export async function ensurePwaIconsGenerated(): Promise<void> {
  const iconsDir = path.resolve(process.cwd(), 'public/icons');

  const targets: Array<{ name: string; size: number; maskable: boolean }> = [
    { name: 'icon-192.png', size: 192, maskable: false },
    { name: 'icon-512.png', size: 512, maskable: false },
    { name: 'icon-maskable-512.png', size: 512, maskable: true },
  ];

  try {
    await fs.mkdir(iconsDir, { recursive: true });
    for (const t of targets) {
      const filePath = path.join(iconsDir, t.name);
      try {
        await fs.access(filePath);
      } catch {
        const pngBuffer = renderCromoforteIconPng(t.size, t.maskable);
        await fs.writeFile(filePath, pngBuffer);
      }
    }
  } catch (err) {
    if (process.env.VERCEL) {
      return;
    }
    throw err;
  }
}
