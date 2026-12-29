import type { PickedImage, PickImageOptions } from './pickImageTypes';
import {
  optimizePickedImage,
  type BitmapPort,
  type CanvasPort,
  type ImageOptimizeDeps,
} from './imageOptimize';

export type { PickedImage, PickImageOptions } from './pickImageTypes';
export { pickedImageToDataUri } from './pickImageTypes';

export function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);

    let settled = false;
    const finish = (result: PickedImage | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(result);
    };

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null); // cancelled
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => finish(null);
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';

        const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        if (base64.length === 0) {
          finish(null);
          return;
        }
        const picked: PickedImage = {
          base64,
          fileName: file.name,
          fileSize: file.size,
          type: file.type,
        };

        optimize(picked).then(finish, () => finish(picked));

        void options;
      };
      reader.readAsDataURL(file);
    });

    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

export function isCameraAvailable(): boolean {
  return false;
}

function decode(base64: string, mime: string): Promise<BitmapPort> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = (): void =>
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: () => {
          img.src = '';
        },
      });
    img.onerror = (): void => reject(new Error('Could not decode this image.'));
    img.src = `data:${mime};base64,${base64}`;
  });
}

function createCanvas(width: number, height: number): CanvasPort {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('This browser does not support a 2D canvas.');
  }
  return {
    draw: (source, targetWidth, targetHeight): void => {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, targetWidth, targetHeight);
      context.drawImage(source as unknown as CanvasImageSource, 0, 0, targetWidth, targetHeight);
    },
    toJpegBase64: (quality): string => {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      return dataUrl.slice(dataUrl.indexOf(',') + 1);
    },
    release: (): void => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

const BROWSER_DEPS: ImageOptimizeDeps = { decode, createCanvas };

function optimize(image: PickedImage): Promise<PickedImage> {
  return optimizePickedImage(image, BROWSER_DEPS).then((result) => ({
    base64: result.base64,
    type: result.type,
    fileSize: result.byteSize,
    ...(image.fileName !== undefined && { fileName: image.fileName }),
  }));
}
