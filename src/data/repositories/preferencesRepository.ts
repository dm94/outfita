import AsyncStorage from '@react-native-async-storage/async-storage';
import { detectDeviceLanguage, isLanguage, type Language } from '../../i18n';
import { encode } from '../storage/serializer';
import { KEY_UI_PREFERENCES } from '../storage/keys';

export type WeightUnit = 'kg' | 'lb';
export type { Language };

export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly weightUnit: WeightUnit;
  readonly language: Language;
}

export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}

function parsePreferences(v: unknown): Preferences | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const okMode = o.themeMode === 'light' || o.themeMode === 'dark' || o.themeMode === 'system';
  const okUnit = o.weightUnit === 'kg' || o.weightUnit === 'lb';
  if (!okMode || !okUnit) return null;
  // Older stored preferences have no language: keep the other settings.
  const language = isLanguage(o.language) ? o.language : detectDeviceLanguage();

  return {
    themeMode: o.themeMode as Preferences['themeMode'],
    weightUnit: o.weightUnit as WeightUnit,
    language,
  };
}

export function isPreferencesShape(v: unknown): v is Preferences {
  return (
    typeof v === 'object' &&
    v !== null &&
    'language' in v &&
    isLanguage(v.language) &&
    parsePreferences(v) !== null
  );
}

interface MinimalAsyncStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

function storage(): MinimalAsyncStorage {
  return AsyncStorage as unknown as MinimalAsyncStorage;
}

export const preferencesRepository: PreferencesRepository = {
  async getPreferences(): Promise<Preferences | null> {
    const raw = await storage().getItem(KEY_UI_PREFERENCES);
    if (raw === null) return null;
    try {
      return parsePreferences(JSON.parse(raw));
    } catch {
      return null;
    }
  },

  async savePreferences(prefs: Preferences): Promise<void> {
    await storage().setItem(KEY_UI_PREFERENCES, encode(prefs));
  },
};
