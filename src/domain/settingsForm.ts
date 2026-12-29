import { DEFAULT_VISION_BASE_URL, type AppSettings } from './types';

export function visionEndpoint(input: string): string {
  return input.trim().replace(/\/+$/, '') || DEFAULT_VISION_BASE_URL;
}

export function isTrustedTransport(url: string): boolean {
  return /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[^\s?#\\]*)?$/i.test(visionEndpoint(url));
}

export function keyForEndpoint(
  saved: Pick<AppSettings, 'visionBaseUrl' | 'visionApiKey'>,
  url: string,
  input: string,
  remove: boolean,
): string {
  if (remove) return '';
  if (input.trim()) return input.trim();
  return visionEndpoint(saved.visionBaseUrl) === visionEndpoint(url) ? saved.visionApiKey : '';
}

export function parseCoordinate(input: string): number | null {
  const value = input.trim().replace(',', '.');
  if (!value) return null;
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? Number(value) : NaN;
}
