import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Garment,
  type Outfit,
} from '../../src/domain/types';
import { createGarmentFromDraft, mergeSettingsWithDefaults } from '../../src/domain/validation';
import {
  createGarmentRepository,
  createInMemoryStore,
  createOutfitRepository,
  createSettingsRepository,
} from '../../src/data/repositories/InMemoryRepository';
import { createAsyncStorageRepositories } from '../../src/data/repositories/AsyncStorageRepository';
import { createMockAsyncStorage } from './mockAsyncStorage';

const draft = (name: string) => ({
  name,
  imageUri: `file:///${name}.jpg`,
  category: 't_shirt' as const,
  colors: ['black' as const],
  warmth: 1 as const,
});

const makeGarment = (name = 'T-shirt'): Garment => createGarmentFromDraft(draft(name));

const makeOutfit = (garmentIds: readonly string[]): Outfit => ({
  id: '76f2a52e-7bb3-4c46-b877-4c4e210184f1',
  name: 'Casual',
  garmentIds,
  favorite: false,
  wearCount: 0,
  lastWornAt: null,
  createdAt: 1,
});

describe('InMemory repositories (contrato list/get/save/remove)', () => {
  it('saves, lists, looks up and deletes items', async () => {
    const store = createInMemoryStore();
    const repo = createGarmentRepository(store);

    expect(await repo.list()).toEqual([]);

    const a = makeGarment('A');
    const b = makeGarment('B');
    await repo.save(a);
    await repo.save(b);
    expect(await repo.list()).toEqual([a, b]);
    expect(await repo.getById(a.id)).toEqual(a);
    expect(await repo.getById('nope')).toBeNull();

    const updated: Garment = { ...a, wearCount: 1 };
    await repo.save(updated);
    expect((await repo.getById(a.id))?.wearCount).toBe(1);
    expect(await repo.list()).toHaveLength(2); // upsert, no duplicates

    await repo.remove(b.id);
    expect(await repo.list()).toEqual([updated]);
  });

  it('preserves outfit insertion order', async () => {
    const store = createInMemoryStore();
    const repo = createOutfitRepository(store);
    const o1 = makeOutfit(['p1']);
    const o2 = { ...makeOutfit(['p2']), id: '76f2a52e-7bb3-4c46-9540-2cb7fbf24b6f' };
    await repo.save(o1);
    await repo.save(o2);
    expect((await repo.list()).map((o) => o.id)).toEqual([o1.id, o2.id]);
  });

  it('uses default settings and validates ranges', async () => {
    const store = createInMemoryStore();
    const repo = createSettingsRepository(store);

    expect(await repo.get()).toEqual(DEFAULT_APP_SETTINGS);

    const good = { coldMaxC: 5, hotMinC: 30 };
    await repo.save(good as AppSettings);
    expect(await repo.get()).toEqual(mergeSettingsWithDefaults(good as AppSettings));

    store.settings = { coldMaxC: 30, hotMinC: 10 } as AppSettings;
    expect(await repo.get()).toEqual(DEFAULT_APP_SETTINGS);
  });
});

describe('AsyncStorage repositories with a mock backend', () => {
  it('persists records and falls back to empty on corruption', async () => {
    const mock = createMockAsyncStorage();
    const repos = createAsyncStorageRepositories(mock);

    const g = makeGarment('One');
    await repos.garments.save(g);
    expect(await repos.garments.list()).toEqual([g]);

    mock.store.set('outfita.garments.v1', 'not-json{');
    expect(await repos.garments.list()).toEqual([]);

    mock.store.set('outfita.settings.v1', '{"coldMaxC":"x"}');
    expect(await repos.settings.get()).toEqual(DEFAULT_APP_SETTINGS);

    mock.store.set('outfita.settings.v1', '{"coldMaxC":30,"hotMinC":10}');
    expect(await repos.settings.get()).toEqual(DEFAULT_APP_SETTINGS);
  });
});
