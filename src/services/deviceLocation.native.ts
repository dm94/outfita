import { NativeModules, PermissionsAndroid } from 'react-native';
import type { DeviceLocationResult } from './types';

interface NativeCoordinates {
  readonly latitude: number;
  readonly longitude: number;
}

// Android build: request approximate location, then read one fix from OutfitaLocation.
export async function getDeviceLocation(): Promise<DeviceLocationResult> {
  if (!NativeModules.OutfitaLocation) return { ok: false, reason: 'unsupported' };
  try {
    const status = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    );
    if (status !== PermissionsAndroid.RESULTS.GRANTED) return { ok: false, reason: 'denied' };
    const coordinates = (await NativeModules.OutfitaLocation.getCurrentLocation()) as
      | NativeCoordinates
      | null
      | undefined;
    if (
      !coordinates ||
      !Number.isFinite(coordinates.latitude) ||
      !Number.isFinite(coordinates.longitude)
    ) {
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true, latitude: coordinates.latitude, longitude: coordinates.longitude };
  } catch (error) {
    const code = (error as { code?: string }).code;
    return { ok: false, reason: code === 'PERMISSION_DENIED' ? 'denied' : 'unavailable' };
  }
}
