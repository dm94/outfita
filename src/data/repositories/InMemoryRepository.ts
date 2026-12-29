import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Garment,
  type Outfit,
} from '../../domain/types';
import { mergeSettingsWithDefaults, validateSettings } from '../../domain/validation';
import type { GarmentRepository, OutfitRepository, SettingsRepository } from './types';

export interface InMemoryStore {
  garments: Map<string, Garment>;
  outfits: Map<string, Outfit>;
  settings: AppSettings | null;
}

export function createInMemoryStore(): InMemoryStore {
  return {
    garments: new Map<string, Garment>(),
    outfits: new Map<string, Outfit>(),
    settings: null,
  };
}

function makeListRepo<T extends { id: string }>(map: Map<string, T>) {
  return {
    list: async (): Promise<readonly T[]> => Array.from(map.values()),
    getById: async (id: string): Promise<T | null> => map.get(id) ?? null,
    save: async (item: T): Promise<void> => {
      map.set(item.id, item);
    },
    remove: async (id: string): Promise<void> => {
      map.delete(id);
    },
  };
}

export function createGarmentRepository(store: InMemoryStore): GarmentRepository {
  return makeListRepo<Garment>(store.garments);
}

export function createOutfitRepository(store: InMemoryStore): OutfitRepository {
  return makeListRepo<Outfit>(store.outfits);
}

export function createSettingsRepository(store: InMemoryStore): SettingsRepository {
  return {
    async get(): Promise<AppSettings> {
      if (store.settings === null) return DEFAULT_APP_SETTINGS;

      const merged = mergeSettingsWithDefaults(store.settings);
      return validateSettings(merged).valid ? merged : DEFAULT_APP_SETTINGS;
    },

    async save(settings: AppSettings): Promise<void> {
      store.settings = settings;
    },
  };
}
