export const STORAGE_NAMESPACE = 'outfita';

export const CURRENT_VERSION = 'v1' as const;

export const KEY_PREFIX = `${STORAGE_NAMESPACE}.${CURRENT_VERSION}` as const;

export const KEY_GARMENTS = 'outfita.garments.v1' as const;

export const KEY_OUTFITS = 'outfita.outfits.v1' as const;

export const KEY_SETTINGS = 'outfita.settings.v1' as const;

export const KEY_UI_PREFERENCES = 'outfita.prefs.v1' as const;

export const ALL_V1_KEYS: readonly string[] = [
  KEY_GARMENTS,
  KEY_OUTFITS,
  KEY_SETTINGS,
  KEY_UI_PREFERENCES,
] as const;

export function isV1Key(key: string): boolean {
  return key.startsWith(`${KEY_PREFIX}.`);
}
