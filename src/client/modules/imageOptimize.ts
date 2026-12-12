export interface ImageOptimizeOptions {
  readonly maxDim?: number;
  readonly quality?: number;
  readonly forceReencode?: boolean;
}

const DEFAULT_THRESHOLD_BYTES = 650 * 1024;
const DEFAULT_MAX_DIM = 1600;
const DEFAULT_QUALITY = 0.84;

/**
 * Le a tag EXIF Orientation (0x0112) nos primeiros 64 KB de um JPEG.
 * Retorna 1 quando nao ha rotacao ou quando o arquivo nao possui EXIF valido.
 */
export async function readJpegExifOrientation(file: File): Promise<number> {
  if (file.type !== 'image/jpeg' && !/\.jpe?g$/i.test(file.name)) {
    return 1;
  }

  try {
    const slice = file.slice(0, 65536);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);
    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return 1;
    }

    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xffda || marker === 0xffd9) {
        break;
      }

      if (offset + 2 > view.byteLength) break;
      const segLength = view.getUint16(offset, false);
      if (segLength < 2 || offset + segLength > view.byteLength) break;

      if (marker === 0xffe1 && segLength >= 16) {
        const exifHeader =
          view.getUint32(offset + 2, false) === 0x45786966 &&
          view.getUint16(offset + 6, false) === 0x0000;

        if (exifHeader) {
          const tiffStart = offset + 8;
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          if (!littleEndian && byteOrder !== 0x4d4d) {
            return 1;
          }
          if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
            return 1;
          }
          const ifdOffset = view.getUint32(tiffStart + 4, littleEndian);
          const dirStart = tiffStart + ifdOffset;
          if (dirStart + 2 > view.byteLength) return 1;

          const entries = view.getUint16(dirStart, littleEndian);
          for (let i = 0; i < entries; i += 1) {
            const entryOffset = dirStart + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOffset, littleEndian);
            if (tag === 0x0112) {
              const value = view.getUint16(entryOffset + 8, littleEndian);
              return value >= 1 && value <= 8 ? value : 1;
            }
          }
          return 1;
        }
      }

      offset += segLength;
    }
  } catch {
    return 1;
  }

  return 1;
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

async function decodeImageSource(
  file: File
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void } | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback para HTMLImageElement abaixo
    }
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

/**
 * Normaliza orientacao EXIF de fotos retrato de celular (inclusive < 650 KB) via Canvas
 * antes do strip de metadados no servidor e redimensiona fotos grandes para envio rapido.
 */
export async function optimizeImageForUpload(
  file: File,
  options: ImageOptimizeOptions = {}
): Promise<File> {
  const maxDim = options.maxDim ?? DEFAULT_MAX_DIM;
  const quality = options.quality ?? DEFAULT_QUALITY;
  const forceReencode = options.forceReencode ?? false;

  const orientation = await readJpegExifOrientation(file);
  const needsOrientationBake = orientation > 1;

  if (!forceReencode && !needsOrientationBake && file.size <= DEFAULT_THRESHOLD_BYTES) {
    return file;
  }

  const decoded = await decodeImageSource(file);
  if (!decoded) {
    return file;
  }

  try {
    let { width, height } = decoded;
    if (width <= 0 || height <= 0) {
      return file;
    }

    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }

    ctx.drawImage(decoded.source, 0, 0, width, height);

    let blob = await canvasToJpegBlob(canvas, quality);
    if (!blob) {
      return file;
    }

    // Para fotos pequenas com orientacao EXIF, reduz levemente a qualidade se o canvas inflou o tamanho
    if (needsOrientationBake && blob.size > file.size) {
      const tighter = await canvasToJpegBlob(canvas, Math.min(quality, 0.78));
      if (tighter && tighter.size < blob.size) {
        blob = tighter;
      }
      if (blob.size > file.size * 1.1) {
        const evenTighter = await canvasToJpegBlob(canvas, Math.min(quality, 0.7));
        if (evenTighter && evenTighter.size < blob.size) {
          blob = evenTighter;
        }
      }
    }

    // Sem necessidade de gravar orientacao EXIF nem recompressao forcada, evita inflar arquivo
    if (!needsOrientationBake && !forceReencode && blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'peca';
    return new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}
