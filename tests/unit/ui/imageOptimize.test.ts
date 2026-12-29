import {
  base64ByteLength,
  fitWithin,
  IMAGE_JPEG_MIME,
  IMAGE_MAX_DIMENSION,
  IMAGE_TARGET_MAX_BYTES,
  optimizePickedImage,
  type BitmapPort,
  type CanvasPort,
  type ImageOptimizeDeps,
} from '../../../src/ui/screens/imageOptimize';

function base64OfBytes(bytes: number): string {
  return 'A'.repeat(Math.ceil((bytes * 4) / 3));
}

function fakeCanvas(byteSizeForQuality: (quality: number) => number, log: number[]): CanvasPort {
  return {
    draw: (): void => undefined,
    toJpegBase64: (quality): string => {
      log.push(quality);
      return base64OfBytes(byteSizeForQuality(quality));
    },
    release: (): void => undefined,
  };
}

function deps(
  width: number,
  height: number,
  byteSizeForQuality: (quality: number) => number,
  log: number[] = [],
): ImageOptimizeDeps & { released: { bitmap: number; canvas: number } } {
  const released = { bitmap: 0, canvas: 0 };
  return {
    released,
    decode: async (): Promise<BitmapPort> => ({
      width,
      height,
      release: (): void => {
        released.bitmap += 1;
      },
    }),
    createCanvas: (): CanvasPort => {
      const canvas = fakeCanvas(byteSizeForQuality, log);
      const innerRelease = canvas.release;
      return {
        ...canvas,
        release: (): void => {
          released.canvas += 1;
          innerRelease();
        },
      };
    },
  };
}

describe('base64ByteLength', () => {
  it('excludes padding from the byte count', () => {
    expect(base64ByteLength('AAAA')).toBe(3);
    expect(base64ByteLength('AAA=')).toBe(2);
    expect(base64ByteLength('AA==')).toBe(1);
    expect(base64ByteLength('')).toBe(0);
  });
});

describe('fitWithin', () => {
  it('scales the longest side while preserving aspect ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
  });

  it('never enlarges a small image', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('respects a custom maximum without rounding to zero', () => {
    expect(fitWithin(2000, 1000, 500)).toEqual({ width: 500, height: 250 });
    expect(fitWithin(4000, 10, 100)).toEqual({ width: 100, height: 1 });
  });

  it('returns zero dimensions for invalid input', () => {
    expect(fitWithin(0, 100)).toEqual({ width: 0, height: 0 });
  });
});

describe('optimizePickedImage', () => {
  it('resizes a large photo and returns JPEG', async () => {
    const d = deps(4000, 3000, () => 200_000);
    const result = await optimizePickedImage(
      { base64: base64OfBytes(5_000_000), type: 'image/heic' },
      d,
    );

    expect(result.type).toBe(IMAGE_JPEG_MIME);
    expect(result.byteSize).toBe(200_000);
    expect(result.base64.length).toBeLessThan(base64OfBytes(5_000_000).length);
  });

  it('reduces quality until the byte budget is met', async () => {
    const log: number[] = [];

    const d = deps(4000, 3000, (quality) => (quality <= 0.5 ? 120_000 : 900_000), log);
    const result = await optimizePickedImage({ base64: base64OfBytes(5_000_000) }, d);

    expect(log.length).toBeGreaterThan(1);
    expect(log[0]).toBeGreaterThan(log[log.length - 1] ?? 0);
    expect(result.byteSize).toBe(120_000);
  });

  it('stops when the result fits the byte budget', async () => {
    const log: number[] = [];
    const d = deps(4000, 3000, () => 100_000, log);
    const result = await optimizePickedImage({ base64: base64OfBytes(5_000_000) }, d);

    expect(log).toHaveLength(1);
    expect(result.byteSize).toBe(100_000);
  });

  it('leaves images within both limits untouched', async () => {
    const original = base64OfBytes(50_000);
    const d = deps(IMAGE_MAX_DIMENSION - 100, 600, () => 999_999);
    const result = await optimizePickedImage({ base64: original, type: 'image/png' }, d);

    expect(result.base64).toBe(original);
    expect(result.type).toBe('image/png');
    expect(result.byteSize).toBe(50_000);
    expect(d.released.canvas).toBe(0);
  });

  it('compresses large files even when dimensions fit', async () => {
    const d = deps(600, 400, () => 120_000);
    const result = await optimizePickedImage(
      { base64: base64OfBytes(IMAGE_TARGET_MAX_BYTES * 3) },
      d,
    );
    expect(result.byteSize).toBe(120_000);
    expect(result.type).toBe(IMAGE_JPEG_MIME);
  });

  it('keeps the original when re-encoding makes it larger', async () => {
    const original = base64OfBytes(5_000_000);

    const d = deps(4000, 3000, () => 9_000_000);
    const result = await optimizePickedImage({ base64: original }, d);

    expect(result.base64).toBe(original);
    expect(result.byteSize).toBe(5_000_000);
  });

  it('keeps the original when decoding fails', async () => {
    const original = base64OfBytes(4_000_000);
    const result = await optimizePickedImage(
      { base64: original, type: 'image/heic' },
      {
        decode: async (): Promise<BitmapPort> => {
          throw new Error('Unsupported HEIC');
        },
        createCanvas: (): CanvasPort => {
          throw new Error('unexpected call');
        },
      },
    );

    expect(result.base64).toBe(original);
    expect(result.type).toBe('image/heic');
  });

  it('releases all bitmaps and canvases', async () => {
    const d = deps(4000, 3000, () => 100_000);
    await optimizePickedImage({ base64: base64OfBytes(5_000_000) }, d);
    expect(d.released.bitmap).toBe(1);
    expect(d.released.canvas).toBe(1);
  });

  it('releases the bitmap when the canvas throws', async () => {
    const released = { bitmap: 0 };
    await expect(
      optimizePickedImage(
        { base64: base64OfBytes(5_000_000) },
        {
          decode: async (): Promise<BitmapPort> => ({
            width: 4000,
            height: 3000,
            release: (): void => {
              released.bitmap += 1;
            },
          }),
          createCanvas: (): CanvasPort => {
            throw new Error('missing 2D context');
          },
        },
      ),
    ).rejects.toThrow('missing 2D context');
    expect(released.bitmap).toBe(1);
  });
});
