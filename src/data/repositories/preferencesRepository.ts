import AsyncStorage from '@react-native-async-storage/async-storage';
import { decode, encode } from '../storage/serializer';
import { KEY_UI_PREFERENCES } from '../storage/keys';

export type WeightUnit = 'kg' | 'lb';

export interface Preferences {
  readonly themeMode: 'light' | 'dark' | 'system';
  readonly weightUnit: WeightUnit;
}

export interface PreferencesRepository {
  getPreferences(): Promise<Preferences | null>;
  savePreferences(prefs: Preferences): Promise<void>;
}

export function isPreferencesShape(v: unknown): v is Preferences {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  const okMode = o.themeMode === 'light' || o.themeMode === 'dark' || o.themeMode === 'system';
  const okUnit = o.weightUnit === 'kg' || o.weightUnit === 'lb';
  return okMode && okUnit;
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
    const result = decode(raw, isPreferencesShape);
    return result.ok ? result.value : null;
  },

  async savePreferences(prefs: Preferences): Promise<void> {
    await storage().setItem(KEY_UI_PREFERENCES, encode(prefs));
  },
};
