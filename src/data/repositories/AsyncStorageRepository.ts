import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, Garment, Outfit } from '../../domain/types';
import { DEFAULT_APP_SETTINGS } from '../../domain/types';
import { mergeSettingsWithDefaults, validateSettings } from '../../domain/validation';
import {
  decode,
  encode,
  isAppSettings,
  isGarmentArray,
  isOutfitArray,
} from '../storage/serializer';
import { KEY_GARMENTS, KEY_OUTFITS, KEY_SETTINGS } from '../storage/keys';
import type { GarmentRepository, OutfitRepository, SettingsRepository } from './types';

export interface AsyncStorageInterface {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export function createAsyncStorageRepositories(injectedStorage: AsyncStorageInterface): {
  readonly garments: GarmentRepository;
  readonly outfits: OutfitRepository;
  readonly settings: SettingsRepository;
} {
  return buildRepositories(injectedStorage);
}

function storage(): AsyncStorageInterface {
  return AsyncStorage as unknown as AsyncStorageInterface;
}

function makeListRepo<T extends { id: string }>(
  store: AsyncStorageInterface,
  key: string,
  guard: (v: unknown) => v is readonly T[],
) {
  const list = async (): Promise<readonly T[]> => {
    const raw = await store.getItem(key);
    if (raw === null) return [];
    const result = decode(raw, guard);
    return result.ok ? result.value : [];
  };
  return {
    list,
    getById: async (id: string): Promise<T | null> => {
      const all = await list();
      return all.find((x) => x.id === id) ?? null;
    },
    save: async (item: T): Promise<void> => {
      const all = await list();
      const exists = all.some((x) => x.id === item.id);
      const next = exists ? all.map((x) => (x.id === item.id ? item : x)) : [...all, item];
      await store.setItem(key, encode(next));
    },
    remove: async (id: string): Promise<void> => {
      const all = await list();
      await store.setItem(key, encode(all.filter((x) => x.id !== id)));
    },
  };
}

function buildRepositories(store: AsyncStorageInterface): {
  readonly garments: GarmentRepository;
  readonly outfits: OutfitRepository;
  readonly settings: SettingsRepository;
} {
  const garments = makeListRepo<Garment>(store, KEY_GARMENTS, isGarmentArray);
  const outfits = makeListRepo<Outfit>(store, KEY_OUTFITS, isOutfitArray);

  const settingsRepo: SettingsRepository = {
    async get(): Promise<AppSettings> {
      const raw = await store.getItem(KEY_SETTINGS);
      if (raw === null) return DEFAULT_APP_SETTINGS;
      const result = decode(raw, isAppSettings);
      if (!result.ok) return DEFAULT_APP_SETTINGS;

      const merged = mergeSettingsWithDefaults(result.value);

      return validateSettings(merged).valid ? merged : DEFAULT_APP_SETTINGS;
    },

    async save(next: AppSettings): Promise<void> {
      await store.setItem(KEY_SETTINGS, encode(next));
    },
  };

  return { garments, outfits, settings: settingsRepo };
}

const realRepos = buildRepositories(storage());

export const garmentRepository: GarmentRepository = realRepos.garments;
export const outfitRepository: OutfitRepository = realRepos.outfits;
export const settingsRepository: SettingsRepository = realRepos.settings;
