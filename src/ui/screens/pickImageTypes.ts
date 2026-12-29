export interface PickedImage {
  readonly base64: string;
  readonly fileName?: string;
  readonly fileSize?: number;
  readonly type?: string;
}

export interface PickImageOptions {
  readonly includeBase64?: boolean;
}

export function pickedImageToDataUri(image: PickedImage): string {
  const mime = image.type !== undefined && image.type.length > 0 ? image.type : 'image/jpeg';
  return `data:${mime};base64,${image.base64}`;
}
