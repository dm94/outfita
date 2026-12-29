import { NativeModules, Platform, Share } from 'react-native';
export const canPickBackup = Platform.OS === 'android';
export async function pickBackup(): Promise<string | null> {
  return NativeModules.WardrobeFiles.document(null, null);
}
export async function exportBackup(json: string, fileName: string): Promise<void> {
  if (canPickBackup) {
    await NativeModules.WardrobeFiles.document(json, fileName);
    return;
  }
  await Share.share({ title: fileName, message: json });
}
