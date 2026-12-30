import { getDeviceLocation } from '../../src/services/deviceLocation';
import { getDeviceLocation as getAndroidLocation } from '../../src/services/deviceLocation.native';
import { NativeModules, PermissionsAndroid } from 'react-native';

jest.mock('react-native', () => ({
  NativeModules: { OutfitaLocation: { getCurrentLocation: jest.fn() } },
  PermissionsAndroid: {
    request: jest.fn(),
    PERMISSIONS: { ACCESS_COARSE_LOCATION: 'coarse' },
    RESULTS: { GRANTED: 'granted' },
  },
}));

const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'navigator', original);
  else Reflect.deleteProperty(globalThis, 'navigator');
});

test('web requests a single low accuracy position with a bounded cache and timeout', async () => {
  const getCurrentPosition = jest.fn((success) =>
    success({ coords: { latitude: 40, longitude: -3 } }),
  );
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { geolocation: { getCurrentPosition } },
  });
  await expect(getDeviceLocation()).resolves.toEqual({ ok: true, latitude: 40, longitude: -3 });
  expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), {
    enableHighAccuracy: false,
    maximumAge: 600000,
    timeout: 15000,
  });
});

test('Android never queries location after permission denial', async () => {
  jest.mocked(PermissionsAndroid.request).mockResolvedValue('denied');
  await expect(getAndroidLocation()).resolves.toEqual({ ok: false, reason: 'denied' });
  expect(PermissionsAndroid.request).toHaveBeenCalledWith('coarse');
  expect(NativeModules.OutfitaLocation.getCurrentLocation).not.toHaveBeenCalled();
});

test('Android reports an unavailable fix without filling coordinates', async () => {
  jest.mocked(PermissionsAndroid.request).mockResolvedValue('granted');
  NativeModules.OutfitaLocation.getCurrentLocation.mockRejectedValue({ code: 'UNAVAILABLE' });
  await expect(getAndroidLocation()).resolves.toEqual({ ok: false, reason: 'unavailable' });
});
