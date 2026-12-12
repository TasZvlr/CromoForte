import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectSafeImageMime, stripImageMetadata } from '../../src/server/services/storage.service.js';

function makePngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); // CRC nao inspecionado pelo stripper de chunks
  return Buffer.concat([len, typeBuf, data, crc]);
}

describe('Storage service unit tests (magic bytes & metadata stripping)', () => {
  it('detects real JPEG, PNG and WebP signatures and rejects unsafe payloads', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    const pngBuf = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    const webpBuf = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');

    assert.deepEqual(detectSafeImageMime(jpegBuf), { mime: 'image/jpeg', ext: '.jpg' });
    assert.deepEqual(detectSafeImageMime(pngBuf), { mime: 'image/png', ext: '.png' });
    assert.deepEqual(detectSafeImageMime(webpBuf), { mime: 'image/webp', ext: '.webp' });

    assert.equal(detectSafeImageMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
    assert.equal(detectSafeImageMime(Buffer.from('<html><body>xss</body></html>')), null);
    assert.equal(detectSafeImageMime(Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00')), null);
    assert.equal(detectSafeImageMime(Buffer.from([0xff, 0xd8])), null);
  });

  it('strips EXIF APP1 and COM comments from JPEG while keeping image scan data', () => {
    const soi = Buffer.from([0xff, 0xd8]);
    const app0Payload = Buffer.from([0x00, 0x06, 0x4a, 0x46, 0x49, 0x46]); // length=6
    const app0 = Buffer.concat([Buffer.from([0xff, 0xe0]), app0Payload]);

    const exifText = Buffer.from('Exif\0\0GPS-SECRET-DATA', 'ascii');
    const app1Len = Buffer.alloc(2);
    app1Len.writeUInt16BE(exifText.length + 2, 0);
    const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), app1Len, exifText]);

    const comText = Buffer.from('CAMERA-COMMENT', 'ascii');
    const comLen = Buffer.alloc(2);
    comLen.writeUInt16BE(comText.length + 2, 0);
    const com = Buffer.concat([Buffer.from([0xff, 0xfe]), comLen, comText]);

    const sosAndEoi = Buffer.from([0xff, 0xda, 0x00, 0x04, 0x11, 0x22, 0xff, 0xd9]);
    const jpegWithMeta = Buffer.concat([soi, app0, app1, com, sosAndEoi]);

    const cleaned = stripImageMetadata(jpegWithMeta, 'image/jpeg');
    assert.equal(cleaned.includes(Buffer.from('GPS-SECRET-DATA')), false);
    assert.equal(cleaned.includes(Buffer.from('CAMERA-COMMENT')), false);
    assert.equal(cleaned.includes(Buffer.from('JFIF')), true);
    assert.equal(cleaned[0], 0xff);
    assert.equal(cleaned[1], 0xd8);
    assert.equal(cleaned[cleaned.length - 2], 0xff);
    assert.equal(cleaned[cleaned.length - 1], 0xd9);
  });

  it('strips eXIf and tEXt metadata chunks from PNG buffers', () => {
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = makePngChunk('IHDR', Buffer.alloc(13));
    const exif = makePngChunk('eXIf', Buffer.from('SECRET-EXIF-PNG'));
    const textChunk = makePngChunk('tEXt', Buffer.from('Author\0Hidden'));
    const idat = makePngChunk('IDAT', Buffer.from([1, 2, 3, 4]));
    const iend = makePngChunk('IEND', Buffer.alloc(0));

    const pngWithMeta = Buffer.concat([sig, ihdr, exif, textChunk, idat, iend]);
    const cleaned = stripImageMetadata(pngWithMeta, 'image/png');

    assert.equal(cleaned.includes(Buffer.from('SECRET-EXIF-PNG')), false);
    assert.equal(cleaned.includes(Buffer.from('Author\0Hidden')), false);
    assert.equal(cleaned.includes(Buffer.from('IHDR')), true);
    assert.equal(cleaned.includes(Buffer.from('IDAT')), true);
    assert.equal(cleaned.includes(Buffer.from('IEND')), true);
  });

  it('strips EXIF and XMP chunks from WebP and clears VP8X metadata flags', () => {
    const vp8xData = Buffer.alloc(10);
    vp8xData[0] = 0x0c; // EXIF (0x08) + XMP (0x04)
    const vp8xHeader = Buffer.alloc(8);
    vp8xHeader.write('VP8X', 0, 'ascii');
    vp8xHeader.writeUInt32LE(vp8xData.length, 4);

    const vp8Data = Buffer.from([0xaa, 0xbb, 0xcc, 0xdd]);
    const vp8Header = Buffer.alloc(8);
    vp8Header.write('VP8 ', 0, 'ascii');
    vp8Header.writeUInt32LE(vp8Data.length, 4);

    const exifData = Buffer.from('EXIF-WEBP-SECRET');
    const exifHeader = Buffer.alloc(8);
    exifHeader.write('EXIF', 0, 'ascii');
    exifHeader.writeUInt32LE(exifData.length, 4);

    const xmpData = Buffer.from('XMP-WEBP-DATA!');
    const xmpHeader = Buffer.alloc(8);
    xmpHeader.write('XMP ', 0, 'ascii');
    xmpHeader.writeUInt32LE(xmpData.length, 4);

    const body = Buffer.concat([
      vp8xHeader,
      vp8xData,
      vp8Header,
      vp8Data,
      exifHeader,
      exifData,
      xmpHeader,
      xmpData,
    ]);
    const riff = Buffer.alloc(12);
    riff.write('RIFF', 0, 'ascii');
    riff.writeUInt32LE(4 + body.length, 4);
    riff.write('WEBP', 8, 'ascii');

    const webpWithMeta = Buffer.concat([riff, body]);
    const cleaned = stripImageMetadata(webpWithMeta, 'image/webp');

    assert.equal(cleaned.includes(Buffer.from('EXIF-WEBP-SECRET')), false);
    assert.equal(cleaned.includes(Buffer.from('XMP-WEBP-DATA!')), false);
    assert.equal(cleaned.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(cleaned.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.equal(cleaned.readUInt32LE(4), cleaned.length - 8);
    // VP8X flags byte fica em offset 12 (RIFF) + 8 (chunk header) = 20
    assert.equal((cleaned[20] ?? 0) & 0x0c, 0);
  });
});
