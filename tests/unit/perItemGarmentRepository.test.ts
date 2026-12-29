import type { Garment, Outfit } from '../../src/domain/types';
import { createBackup } from '../../src/domain/backup';
import { createMockAsyncStorage } from './mockAsyncStorage';
import {
  eraseLocalRows,
  createPerItemGarmentRepository,
  createWardrobe,
  writePerItemGarments,
  readHead,
  type PerItemStorage,
} from '../../src/data/repositories/perItemGarmentRepository';

const LEGACY_KEY = 'outfita.garments.v1';

let mockStore: Map<string, string>;

const store = (): PerItemStorage => ({
  getItem: async (k) => mockStore.get(k) ?? null,
  setItem: async (k, v) => {
    mockStore.set(k, v);
  },
  removeItem: async (k) => {
    mockStore.delete(k);
  },
});

function garment(id: string, extra: Partial<Garment> = {}): Garment {
  return {
    id,
    name: `P ${id}`,
    imageUri: 'file:///x.jpg',
    category: 't_shirt',
    tags: [],
    colors: ['blue'],
    warmth: 1,
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1000,
    updatedAt: 1000,
    ...extra,
  };
}

describe('perItemGarmentRepository', () => {
  beforeEach(() => {
    mockStore = new Map();
  });

  test('reads legacy metadata in individual rows', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('a'));
    for (const [key, row] of mockStore) {
      mockStore.set(key, row.replace('"t_shirt"', '"abrigo"').replace('"blue"', '"rojo"'));
    }
    expect(await createPerItemGarmentRepository(store()).getById('a')).toMatchObject({
      category: 'coat',
      colors: ['red'],
    });
  });

  test('save/list/getById round trip with separate keys', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('a'));
    await repo.save(garment('b'));
    expect(await repo.list()).toHaveLength(2);
    expect((await repo.getById('b'))?.id).toBe('b');

    expect(mockStore.has('outfita.garments.v1.g.a')).toBe(true);
    expect(mockStore.has('outfita.garments.v1.g.b')).toBe(true);
  });

  test('updates an existing item without duplicates', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('a'));
    await repo.save(garment('a', { name: 'Renombrada' }));
    expect(await repo.list()).toHaveLength(1);
    expect((await repo.getById('a'))?.name).toBe('Renombrada');
  });

  test('removes the item from the index and active queries', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('a'));
    await repo.save(garment('b'));
    await repo.remove('a');
    expect(await repo.list()).toHaveLength(1);
    expect(await repo.getById('a')).toBeNull();
    expect(await readHead(store())).toEqual(['b']);
  });

  test('migrates a single blob and removes it after success', async () => {
    mockStore.set(LEGACY_KEY, JSON.stringify([garment('m1'), garment('m2')]));
    const repo = createPerItemGarmentRepository(store());
    expect(await repo.list()).toHaveLength(2);
    expect(mockStore.has(LEGACY_KEY)).toBe(false);
    expect(await readHead(store())).toEqual(['m1', 'm2']);
  });

  test('migrates the intermediate chunk format', async () => {
    mockStore.set('outfita.garments.v1.c.0', JSON.stringify([garment('k1')]));
    mockStore.set('outfita.garments.v1.c.1', JSON.stringify([garment('k2')]));
    mockStore.set('outfita.garments.v1.head', JSON.stringify({ chunks: [1, 1] }));
    const repo = createPerItemGarmentRepository(store());
    expect(await repo.list()).toHaveLength(2);
    expect(mockStore.has('outfita.garments.v1.c.0')).toBe(false);
    expect(await readHead(store())).toEqual(['k1', 'k2']);
  });

  test('skips a missing row without losing the remaining items', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('a'));
    await repo.save(garment('b'));
    mockStore.delete('outfita.garments.v1.g.a');
    const all = await repo.list();
    expect(all).toHaveLength(1);
    expect(all[0]?.id).toBe('b');
  });

  test.each(['{"nope":', '[{"id":42}]'])('preserves invalid original data %s', async (raw) => {
    mockStore.set(LEGACY_KEY, raw);
    const repo = createPerItemGarmentRepository(store());
    expect(await repo.list()).toEqual([]);
    await expect(repo.save(garment('new'))).rejects.toThrow();
    expect(mockStore.get(LEGACY_KEY)).toBe(raw);
    expect(await readHead(store())).toBeNull();
  });

  test.each(['blob', 'chunks'])(
    'retries %s migration after running out of space',
    async (format) => {
      const original = [garment('a'), garment('b')];
      if (format === 'blob') {
        mockStore.set(LEGACY_KEY, JSON.stringify(original));
      } else {
        original.forEach((g, index) =>
          mockStore.set(`${LEGACY_KEY}.c.${index}`, JSON.stringify([g])),
        );
        mockStore.set(`${LEGACY_KEY}.head`, JSON.stringify({ chunks: [1, 1] }));
      }
      const originalEntries = [...mockStore];
      const failing = store();
      const write = failing.setItem;
      let writes = 0;
      failing.setItem = async (key, value) => {
        if (++writes === 2) throw new Error('ENOSPC');
        await write(key, value);
      };
      await expect(createPerItemGarmentRepository(failing).list()).rejects.toThrow();
      for (const [key, raw] of originalEntries) expect(mockStore.get(key)).toBe(raw);
      expect(await readHead(store())).toBeNull();
      expect(await createPerItemGarmentRepository(store()).list()).toEqual(original);
    },
  );

  test('preserves existing items on write before first read', async () => {
    mockStore.set(LEGACY_KEY, JSON.stringify([garment('before')]));
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('after'));
    expect(await repo.list()).toEqual([garment('before'), garment('after')]);
  });

  test('serializes concurrent inserts and deletes without losing IDs', async () => {
    const repo = createPerItemGarmentRepository(store());
    await repo.save(garment('previous'));
    const added = Array.from({ length: 10 }, (_, i) => garment(String(i)));
    await Promise.all([repo.remove('previous'), ...added.map((g) => repo.save(g))]);
    expect(await repo.list()).toEqual(added);
    expect(await readHead(store())).toEqual(added.map((g) => g.id));
  });

  test('replaces active rows without exposing removed items', async () => {
    const storage = store();
    await writePerItemGarments(storage, [garment('a'), garment('b')]);
    await writePerItemGarments(storage, [garment('b')]);
    const repo = createPerItemGarmentRepository(storage);
    expect(await repo.getById('a')).toBeNull();
    expect(await repo.list()).toEqual([garment('b')]);
  });
});

describe('wardrobe reads and recovery', () => {
  const prior = garment('a', { imageUri: 'data:image/jpeg;base64,QUJD' });
  const outfit: Outfit = {
    id: 'casual',
    name: 'Casual',
    favorite: true,
    garmentIds: [prior.id],
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1000,
  };
  const incoming = createBackup(
    [garment('a', { name: 'New photo' }), garment('b')],
    [{ ...outfit, name: 'Nuevo', garmentIds: ['b'] }],
  );

  async function seed() {
    const storage = createMockAsyncStorage();
    const wardrobe = createWardrobe(storage);
    await wardrobe.garments.save(prior);
    await wardrobe.outfits.save(outfit);
    return { storage, wardrobe };
  }

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('logs all items and the outfit in one recoverable operation', async () => {
    const { storage, wardrobe } = await seed();
    const b = garment('b');
    const pair = { ...outfit, garmentIds: [prior.id, b.id] };
    await wardrobe.garments.save(b);
    await wardrobe.outfits.save(pair);
    const write = storage.setItem;
    storage.setItem = async (key, value) => {
      if (key === LEGACY_KEY + '.head') throw new Error('ENOSPC');
      await write(key, value);
    };
    await expect(wardrobe.wear(pair.garmentIds, pair.id, 2000)).rejects.toThrow();
    storage.setItem = write;
    const reopened = createWardrobe(storage);
    expect(await reopened.garments.list()).toEqual([prior, b]);
    expect(await reopened.outfits.list()).toEqual([pair]);
    await reopened.wear(pair.garmentIds, pair.id, 2500);
    const usage = { wearCount: 1, lastWornAt: 2500, wornAt: [2500] };
    expect(await reopened.garments.list()).toMatchObject([usage, usage]);
    expect(await reopened.outfits.list()).toMatchObject([usage]);
  });

  test('undo preserves earlier wears and subsequent edits', async () => {
    const { storage, wardrobe } = await seed();
    await wardrobe.wear(outfit.garmentIds, outfit.id, 2000);
    await wardrobe.wear(outfit.garmentIds, outfit.id, 3000);
    const used = await wardrobe.garments.getById(prior.id);
    await wardrobe.garments.save({ ...used!, priceCents: 1250, inLaundry: true });
    await expect(wardrobe.undoWear(2000)).rejects.toThrow();
    await wardrobe.undoWear(3000);
    const reopened = createWardrobe(storage);
    const usage = { wearCount: 1, lastWornAt: 2000, wornAt: [2000] };
    expect(await reopened.garments.list()).toMatchObject([
      { ...usage, priceCents: 1250, inLaundry: true },
    ]);
    expect(await reopened.outfits.list()).toMatchObject([usage]);
    await expect(reopened.undoWear(3000)).rejects.toThrow();
    await reopened.undoWear(2000);
    expect(await reopened.outfits.list()).toMatchObject([
      { wearCount: 0, lastWornAt: null, wornAt: [] },
    ]);
  });

  test('failed undo leaves all counters intact', async () => {
    const { storage, wardrobe } = await seed();
    await wardrobe.wear(outfit.garmentIds, outfit.id, 2000);
    const write = storage.setItem;
    storage.setItem = async (key, value) => {
      if (key === LEGACY_KEY + '.head') throw new Error('ENOSPC');
      await write(key, value);
    };
    await expect(wardrobe.undoWear(2000)).rejects.toThrow();
    const reopened = createWardrobe(storage);
    expect(await reopened.garments.list()).toMatchObject([{ wearCount: 1 }]);
    expect(await reopened.outfits.list()).toMatchObject([{ wearCount: 1 }]);
  });

  test('prevents partial wear updates for missing or unavailable items and changed outfits', async () => {
    const { wardrobe } = await seed();
    const dirty = garment('b', { inLaundry: true });
    const clean = garment('c');
    await wardrobe.garments.save(dirty);
    await wardrobe.garments.save(clean);
    await expect(wardrobe.wear([prior.id, 'missing'], null, 2000)).rejects.toThrow();
    await expect(wardrobe.wear([clean.id], outfit.id, 2000)).rejects.toThrow();
    await expect(wardrobe.wear([prior.id, dirty.id], null, 2000)).rejects.toThrow();
    expect(await wardrobe.garments.list()).toEqual([prior, dirty, clean]);
    expect(await wardrobe.outfits.list()).toEqual([outfit]);
  });

  test('migrates embedded photos and legacy outfits together', async () => {
    const storage = createMockAsyncStorage();
    storage.store.set(LEGACY_KEY + '.head', JSON.stringify({ ids: [prior.id] }));
    storage.store.set(LEGACY_KEY + '.g.a', JSON.stringify(prior));
    storage.store.set('outfita.outfits.v1', JSON.stringify([outfit]));
    const wardrobe = createWardrobe(storage);
    expect(await wardrobe.exportBackup()).toMatchObject({ garments: [prior], outfits: [outfit] });
    expect(storage.store.has('outfita.outfits.v1')).toBe(false);
    expect(await createWardrobe(storage).garments.getById(prior.id)).toEqual(prior);
  });

  test('cleans up only orphaned rows after interruption and retains snapshots', async () => {
    const { storage, wardrobe } = await seed();
    await wardrobe.restore(incoming);
    const orphan = LEGACY_KEY + '.photo.999.0';
    const other = 'outfita.settings.v1';
    storage.store.set(orphan, 'photo');
    storage.store.set(other, '{}');
    const reopened = createWardrobe({
      ...storage,
      getAllKeys: async () => [...storage.store.keys()],
    });
    const latest = Math.max(...(await reopened.versions()));
    expect(storage.store.has(orphan)).toBe(false);
    expect(storage.store.get(other)).toBe('{}');
    await reopened.recover(latest);
    expect(await reopened.garments.list()).toEqual([prior]);
  });

  test('rejects snapshots with missing photos', async () => {
    const { storage, wardrobe } = await seed();
    await wardrobe.restore(incoming);
    const version = Math.max(...(await wardrobe.versions()));
    for (const [key, value] of storage.store) {
      if (value === prior.imageUri) storage.store.delete(key);
    }
    await expect(wardrobe.recover(version)).rejects.toThrow();
    expect(await wardrobe.garments.list()).toEqual(incoming.garments);
    expect(await wardrobe.outfits.list()).toEqual(incoming.outfits);
  });

  test('preserves the previous wardrobe after each simulated write failure', async () => {
    const reference = await seed();
    const writes = jest.mocked(reference.storage.setItem);
    writes.mockClear();
    await reference.wardrobe.restore(incoming);
    const commit = writes.mock.calls.findIndex(([key]) => key === LEGACY_KEY + '.head');
    expect(commit).toBeGreaterThan(0);
    for (let failAt = 0; failAt <= commit; failAt += 1) {
      const { storage, wardrobe } = await seed();
      const write = storage.setItem;
      let index = 0;
      storage.setItem = async (key, raw) => {
        if (index++ >= failAt) throw new Error('ENOSPC');
        await write(key, raw);
      };
      await expect(wardrobe.restore(incoming)).rejects.toThrow();
      storage.setItem = write;
      const restarted = createWardrobe(storage);
      expect(await restarted.garments.list()).toEqual([prior]);
      expect(await restarted.outfits.list()).toEqual([outfit]);
      await restarted.restore(incoming);
      expect(await restarted.garments.list()).toEqual(incoming.garments);
      expect(await restarted.outfits.list()).toEqual(incoming.outfits);
    }
  });

  test('recovers previous photos and outfits after replacing existing IDs', async () => {
    const { storage, wardrobe } = await seed();
    const before = await wardrobe.versions();
    await wardrobe.restore(incoming);
    const reopened = createWardrobe(storage);
    const version = (await reopened.versions()).find((timestamp) => !before.includes(timestamp));
    if (version === undefined) throw new Error('Missing pre-import snapshot');
    await reopened.recover(version);
    expect(await reopened.garments.list()).toEqual([prior]);
    expect(await reopened.outfits.list()).toEqual([outfit]);
    expect(await reopened.garments.getById('b')).toBeNull();
  });

  test('keeps three daily versions and can recover the oldest', async () => {
    const now = jest.spyOn(Date, 'now');
    const start = Date.UTC(2026, 1, 1, 12);
    now.mockReturnValue(start);
    const { wardrobe } = await seed();
    for (let day = 1; day <= 5; day += 1) {
      now.mockReturnValue(start + 86400000 * day);
      await wardrobe.garments.save(garment('a', { wearCount: day }));
      await wardrobe.garments.save(garment('a', { wearCount: day * 10 }));
    }
    const versions = await wardrobe.versions();
    expect(versions).toHaveLength(3);
    await wardrobe.recover(Math.min(...versions));
    expect((await wardrobe.garments.getById('a'))?.wearCount).toBe(20);
  });

  test('skips photos for statistics and batches full reads', async () => {
    const storage = createMockAsyncStorage();
    const data = Array.from({ length: 17 }, (_, i) =>
      garment(String(i), { imageUri: prior.imageUri }),
    );
    await createWardrobe(storage).restore(createBackup(data, []));
    const garments = createWardrobe(storage).garments;
    const get = jest.mocked(storage.getItem);
    const batch = jest.mocked(storage.multiGet);
    get.mockClear();
    batch.mockClear();
    const metadata = await garments.listMetadata();
    expect(metadata.map((g) => g.id)).toEqual(data.map((g) => g.id));
    expect(metadata[0]).not.toHaveProperty('imageUri');
    const keys = [
      ...get.mock.calls.map(([key]) => key),
      ...batch.mock.calls.flatMap(([group]) => group),
    ];
    for (const key of keys) expect(storage.store.get(key) ?? '').not.toContain(prior.imageUri);
    batch.mockClear();
    expect(await garments.list()).toEqual(data);
    expect(batch.mock.calls.some(([group]) => group.length > 1)).toBe(true);
  });
});

it('erases queued wardrobe writes and snapshots but keeps unrelated origin data', async () => {
  mockStore = new Map([
    ['unrelated', 'keep'],
    ['outfita.settings.v1', 'private'],
    ['outfita.garments.v1.photo.orphan', 'photo'],
  ]);
  const storage = {
    ...store(),
    getAllKeys: async () => [...mockStore.keys()],
    multiRemove: async (keys: string[]) => {
      for (const key of keys) mockStore.delete(key);
    },
  };
  const repo = createPerItemGarmentRepository(storage);
  await Promise.all([repo.save(garment('one')), eraseLocalRows(storage)]);
  expect([...mockStore.entries()]).toEqual([['unrelated', 'keep']]);
});
