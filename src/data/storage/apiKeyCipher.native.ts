import { NativeModules } from 'react-native';
import type { ApiKeyCipher } from '../repositories/protectedSettings';

// Missing native support must reject the save instead of falling back to plain text.
export const apiKeyCipher: ApiKeyCipher = {
  encrypt: (value, endpoint) => NativeModules.OutfitaSecrets.encrypt(value, endpoint),
  decrypt: (value, endpoint) => NativeModules.OutfitaSecrets.decrypt(value, endpoint),
};
