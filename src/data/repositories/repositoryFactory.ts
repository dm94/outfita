import { createInMemoryStore, createSettingsRepository } from './InMemoryRepository';
import { createInMemoryPreferencesRepository } from './InMemoryPreferencesRepository';
import { settingsRepository } from './AsyncStorageRepository';
import { createWardrobe, wardrobe } from './perItemGarmentRepository';
import { preferencesRepository } from './preferencesRepository';
import type { GarmentRepository, OutfitRepository, SettingsRepository } from './types';
import type { PreferencesRepository } from './preferencesRepository';

export interface Repositories {
  readonly garmentRepository: GarmentRepository & Pick<typeof wardrobe.garments, 'listMetadata'>;
  readonly undoWear: typeof wardrobe.undoWear;
  readonly wear: typeof wardrobe.wear;
  readonly backups: Pick<typeof wardrobe, 'recover' | 'restore' | 'versions' | 'exportBackup'>;
  readonly outfitRepository: OutfitRepository;
  readonly settingsRepository: SettingsRepository;

  readonly preferencesRepository: PreferencesRepository;
}

export function isTestEnvironment(): boolean {
  const g = globalThis as any;
  return g.process?.env?.NODE_ENV === 'test';
}

function memoryStore() {
  const values = new Map<string, string>();
  return {
    settings: createInMemoryStore(),
    wardrobe: createWardrobe({
      getItem: async (key) => values.get(key) ?? null,
      setItem: async (key, value) => {
        values.set(key, value);
      },
      removeItem: async (key) => {
        values.delete(key);
      },
    }),
  };
}

let _testStore: ReturnType<typeof memoryStore> | null = null;

function getTestStore() {
  if (!_testStore) {
    _testStore = memoryStore();
  }
  return _testStore;
}

export function resetTestStore(): void {
  _testStore = null;
}

export function createRepositories(): Repositories {
  if (isTestEnvironment()) {
    const store = getTestStore();
    return Object.freeze({
      garmentRepository: store.wardrobe.garments,
      undoWear: store.wardrobe.undoWear,
      wear: store.wardrobe.wear,
      backups: store.wardrobe,
      outfitRepository: store.wardrobe.outfits,
      settingsRepository: createSettingsRepository(store.settings),
      preferencesRepository: createInMemoryPreferencesRepository(),
    });
  }

  return Object.freeze({
    garmentRepository: wardrobe.garments,
    outfitRepository: wardrobe.outfits,
    undoWear: wardrobe.undoWear,
    wear: wardrobe.wear,
    backups: wardrobe,
    settingsRepository,
    preferencesRepository,
  });
}

export const repositories: Repositories = createRepositories();
