export const IMAGE_MAX_DIMENSION = 1280;

export const IMAGE_JPEG_QUALITY = 0.8;

export const IMAGE_MIN_JPEG_QUALITY = 0.45;

export const IMAGE_TARGET_MAX_BYTES = 400_000;

export const IMAGE_JPEG_MIME = 'image/jpeg';

export const IMAGE_QUALITY_STEPS: readonly number[] = [
  IMAGE_JPEG_QUALITY,
  (IMAGE_JPEG_QUALITY + IMAGE_MIN_JPEG_QUALITY) / 2,
  IMAGE_MIN_JPEG_QUALITY,
];

export function base64ByteLength(base64: string): number {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function fitWithin(
  width: number,
  height: number,
  max: number = IMAGE_MAX_DIMENSION,
): { readonly width: number; readonly height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface BitmapPort {
  readonly width: number;
  readonly height: number;

  release(): void;
}

export interface CanvasPort {
  draw(source: BitmapPort, width: number, height: number): void;

  toJpegBase64(quality: number): string;
  release(): void;
}

export interface ImageOptimizeDeps {
  readonly decode: (base64: string, mime: string) => Promise<BitmapPort>;
  readonly createCanvas: (width: number, height: number) => CanvasPort;
}

function isWorse(original: number, candidate: number): boolean {
  return candidate >= original;
}

export async function optimizePickedImage(
  image: { readonly base64: string; readonly type?: string },
  deps: ImageOptimizeDeps,
): Promise<{ readonly base64: string; readonly type: string; readonly byteSize: number }> {
  const originalMime =
    image.type !== undefined && image.type.length > 0 ? image.type : IMAGE_JPEG_MIME;
  const originalBytes = base64ByteLength(image.base64);

  let bitmap: BitmapPort;
  try {
    bitmap = await deps.decode(image.base64, originalMime);
  } catch {
    return { base64: image.base64, type: originalMime, byteSize: originalBytes };
  }

  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const needsResize = width !== bitmap.width || height !== bitmap.height;

    if (!needsResize && originalBytes <= IMAGE_TARGET_MAX_BYTES) {
      return { base64: image.base64, type: originalMime, byteSize: originalBytes };
    }

    let best: { base64: string; byteSize: number } | null = null;

    for (const quality of IMAGE_QUALITY_STEPS) {
      const canvas = deps.createCanvas(width, height);
      try {
        canvas.draw(bitmap, width, height);
        const base64 = canvas.toJpegBase64(quality);
        const byteSize = base64ByteLength(base64);
        if (byteSize > 0 && !isWorse(originalBytes, byteSize)) {
          if (best === null || byteSize < best.byteSize) best = { base64, byteSize };
        }
        if (byteSize <= IMAGE_TARGET_MAX_BYTES) break;
      } finally {
        canvas.release();
      }
    }

    if (best === null) {
      return { base64: image.base64, type: originalMime, byteSize: originalBytes };
    }
    return { base64: best.base64, type: IMAGE_JPEG_MIME, byteSize: best.byteSize };
  } finally {
    bitmap.release();
  }
}
