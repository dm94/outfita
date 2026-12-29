import { NativeModules, Platform } from 'react-native';
import {
  launchImageLibrary,
  type Asset,
  type ImageLibraryOptions,
} from 'react-native-image-picker';
import type { PickedImage, PickImageOptions } from './pickImageTypes';
import { IMAGE_JPEG_QUALITY, IMAGE_MAX_DIMENSION, IMAGE_TARGET_MAX_BYTES } from './imageOptimize';

export type { PickedImage, PickImageOptions } from './pickImageTypes';
export { pickedImageToDataUri } from './pickImageTypes';

const android = Platform.OS === 'android';
const DEFAULT_OPTIONS: ImageLibraryOptions = {
  mediaType: 'photo',
  selectionLimit: 1,
  includeBase64: !android,
  quality: android ? 1 : IMAGE_JPEG_QUALITY,
  maxWidth: android ? 0 : IMAGE_MAX_DIMENSION,
  maxHeight: android ? 0 : IMAGE_MAX_DIMENSION,
};

export function pickImage(options: PickImageOptions = {}): Promise<PickedImage | null> {
  void options;
  return launchImageLibrary(DEFAULT_OPTIONS).then(async (response) => {
    if (response.errorCode) throw new Error(response.errorCode);
    if (response.didCancel === true) {
      return null;
    }
    const asset: Asset | undefined = response.assets?.[0];
    if (android && asset?.uri) {
      const base64: string = await NativeModules.WardrobeFiles.photo(
        asset.uri,
        IMAGE_MAX_DIMENSION,
        IMAGE_TARGET_MAX_BYTES,
      );
      return { base64, type: 'image/jpeg' };
    }
    const base64 = asset?.base64;
    if (base64 === undefined || base64.length === 0) {
      return null;
    }
    return {
      base64,
      ...(asset?.fileName !== undefined && { fileName: asset.fileName }),
      ...(asset?.fileSize !== undefined && { fileSize: asset.fileSize }),
      ...(asset?.type !== undefined && { type: asset.type }),
    };
  });
}

export function isCameraAvailable(): boolean {
  return false;
}
