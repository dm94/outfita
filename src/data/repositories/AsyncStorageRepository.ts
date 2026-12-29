import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Garment, Outfit } from '../../domain/types';
import { apiKeyCipher } from '../storage/apiKeyCipher';
import { createProtectedSettings } from './protectedSettings';
import { decode, encode, isGarmentArray, isOutfitArray } from '../storage/serializer';
import { KEY_GARMENTS, KEY_OUTFITS } from '../storage/keys';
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

  const settingsRepo = createProtectedSettings(store, apiKeyCipher);

  return { garments, outfits, settings: settingsRepo };
}

const realRepos = buildRepositories(storage());

export const garmentRepository: GarmentRepository = realRepos.garments;
export const outfitRepository: OutfitRepository = realRepos.outfits;
export const settingsRepository: SettingsRepository = realRepos.settings;
