import { readWardrobeField } from '../../domain/legacyGarments';
import { latestUsage, withoutLastUsage } from '../../domain/wardrobe';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createBackup, parseBackup, planRestore, type Backup } from '../../domain/backup';
import type { Garment, Outfit } from '../../domain/types';
import { markGarmentWorn, markOutfitWorn } from '../../domain/validation';
import { isGarment, isGarmentArray, isOutfitArray, isGarmentMetadata } from '../storage/serializer';
import { KEY_GARMENTS, KEY_OUTFITS } from '../storage/keys';
import type { GarmentRepository, OutfitRepository } from './types';
import { t } from '../../i18n';

const HEAD = KEY_GARMENTS + '.head';
const ITEM = KEY_GARMENTS + '.g.';
const PHOTO = KEY_GARMENTS + '.photo.';
const CHUNK = KEY_GARMENTS + '.c.';
const REVISION = KEY_GARMENTS + '.revision.';
const invalidMessage = (): string => t('storage.corrupted');

export interface PerItemStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  multiGet?(keys: readonly string[]): Promise<readonly (readonly [string, string | null])[]>;
  getAllKeys?(): Promise<readonly string[]>;
}

interface Row {
  id: string;
  meta: string;
  photo: string | null;
}

interface Snapshot {
  rows: Row[];
  outfits: readonly Outfit[];
}

interface Version extends Snapshot {
  timestamp: number;
}

interface Head extends Snapshot {
  versions: Version[];
  revision: number;
}

class CorruptData extends Error {}

function decode(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw, readWardrobeField);
  } catch {
    return undefined;
  }
}

function validIds(ids: unknown): ids is string[] {
  return (
    Array.isArray(ids) &&
    ids.every((id) => typeof id === 'string' && id.length > 0) &&
    new Set(ids).size === ids.length
  );
}

export async function readHead(store: PerItemStorage): Promise<readonly string[] | null> {
  const head = decode(await store.getItem(HEAD)) as { ids?: unknown } | null;
  return validIds(head?.ids) ? head.ids : null;
}

function validSnapshot(value: Snapshot): boolean {
  return (
    Array.isArray(value?.rows) &&
    isOutfitArray(value.outfits) &&
    value.rows.every(
      (row) =>
        typeof row?.meta === 'string' &&
        (row.meta.startsWith(ITEM) || row.meta.startsWith(REVISION)) &&
        (row.photo === null || (typeof row.photo === 'string' && row.photo.startsWith(PHOTO))),
    ) &&
    validIds(value.rows.map((row) => row.id)) &&
    validIds(value.outfits.map((o) => o.id))
  );
}

function keys(head: Head): Set<string> {
  const retained = new Set<string>();
  for (const snapshot of [head, ...head.versions]) {
    for (const row of snapshot.rows) {
      retained.add(row.meta);
      if (row.photo !== null) retained.add(row.photo);
    }
  }
  return retained;
}

async function clean(store: PerItemStorage, obsolete: Iterable<string>): Promise<void> {
  for (const key of obsolete) {
    await store.removeItem(key).catch(() => undefined);
  }
}

type Metadata = Omit<Garment, 'imageUri'>;
function readRows(store: PerItemStorage, rows: Row[]): Promise<Garment[]>;
function readRows(store: PerItemStorage, rows: Row[], metadataOnly: true): Promise<Metadata[]>;
async function readRows(
  store: PerItemStorage,
  rows: Row[],
  metadataOnly = false,
): Promise<Metadata[]> {
  const result: Metadata[] = [];
  for (let i = 0; i < rows.length; i += 8) {
    const batch = rows.slice(i, i + 8);
    const requested = batch.flatMap((row) =>
      metadataOnly || row.photo === null ? [row.meta] : [row.meta, row.photo],
    );
    const values = store.multiGet
      ? new Map(await store.multiGet(requested))
      : new Map(
          await Promise.all(requested.map(async (key) => [key, await store.getItem(key)] as const)),
        );
    for (const row of batch) {
      const parsed = decode(values.get(row.meta) ?? null);
      if (!isGarmentMetadata(parsed) || parsed.id !== row.id) continue;
      if (metadataOnly) {
        result.push(parsed);
      } else {
        const garment =
          row.photo === null ? parsed : { ...parsed, imageUri: values.get(row.photo) };
        if (isGarment(garment)) result.push(garment);
      }
    }
  }
  return result;
}

async function commit(
  store: PerItemStorage,
  previous: Head,
  changes: { garments?: readonly (Garment | Row)[]; outfits?: readonly Outfit[] },
  mode: 'daily' | 'always' | 'none',
  obsolete: string[] = [],
): Promise<Head> {
  const revision = previous.revision + 1;
  const retained = keys(previous);
  const oldRows = new Map(previous.rows.map((row) => [row.id, row]));
  const staged: string[] = [];
  async function write(key: string, value: string) {
    staged.push(key);
    await store.setItem(key, value);
    if ((await store.getItem(key)) !== value) throw new Error(t('storage.verifyWrite'));
  }
  try {
    const rows: Row[] = [];
    for (const entry of changes.garments ?? previous.rows) {
      if (!('imageUri' in entry)) {
        rows.push(entry);
        continue;
      }
      if (!isGarment(entry)) throw new Error(t('storage.invalidItem'));
      const { id, imageUri, ...fields } = entry;
      const base = ITEM + encodeURIComponent(id);
      const suffix = revision + '.' + rows.length;
      const meta = retained.has(base) ? REVISION + suffix : base;
      const old = oldRows.get(id);
      let photo = old?.photo;
      if (!photo || (await store.getItem(photo)) !== imageUri) {
        photo = PHOTO + suffix;
        await write(photo, imageUri);
      }
      await write(meta, JSON.stringify({ id, ...fields }));
      rows.push({ id, meta, photo });
    }
    const latest = previous.versions[0]?.timestamp ?? 0;
    const timestamp = Math.max(Date.now(), latest + 1);
    const save =
      mode === 'always' ||
      (mode === 'daily' && new Date(timestamp).toDateString() !== new Date(latest).toDateString());
    const versions =
      save && (previous.rows.length || previous.outfits.length)
        ? [
            { timestamp, rows: previous.rows, outfits: previous.outfits },
            ...previous.versions,
          ].slice(0, 3)
        : previous.versions;
    const head = { rows, outfits: changes.outfits ?? previous.outfits, versions, revision };
    if (!validSnapshot(head)) throw new CorruptData(invalidMessage());
    const serialized = JSON.stringify({ ...head, ids: rows.map((row) => row.id) });
    if (serialized.length > 600000) throw new Error(t('storage.indexTooLarge'));
    await store.setItem(HEAD, serialized);
    const keep = keys(head);
    await clean(
      store,
      [...retained, ...obsolete].filter((key) => !keep.has(key)),
    );
    return head;
  } catch (error) {
    await clean(store, staged);
    throw error;
  }
}

async function load(store: PerItemStorage): Promise<Head> {
  const raw = await store.getItem(HEAD);
  const parsed = decode(raw) as (Partial<Head> & { ids: string[]; chunks: number[] }) | null;
  if (parsed && typeof parsed === 'object' && 'revision' in parsed) {
    const stored = parsed as Head;
    if (
      !validSnapshot(stored) ||
      !Array.isArray(parsed.versions) ||
      !parsed.versions.every(
        (version) => validSnapshot(version) && Number.isFinite(version.timestamp),
      ) ||
      !Number.isSafeInteger(parsed.revision) ||
      !validIds(parsed.ids) ||
      parsed.ids.length !== stored.rows.length ||
      stored.rows.some((row, i) => row.id !== parsed.ids[i])
    ) {
      throw new CorruptData(invalidMessage());
    }
    return stored;
  }
  const outfitsRaw = await store.getItem(KEY_OUTFITS);
  const outfits = outfitsRaw === null ? [] : decode(outfitsRaw);
  if (!isOutfitArray(outfits)) throw new CorruptData(invalidMessage());
  const empty: Head = { rows: [], outfits, revision: 0, versions: [] };
  const obsolete: string[] = outfitsRaw === null ? [] : [KEY_OUTFITS];
  const garments: Garment[] = [];
  if (validIds(parsed?.ids)) {
    empty.rows = parsed.ids.map((id) => ({ id, meta: ITEM + encodeURIComponent(id), photo: null }));
    garments.push(...(await readRows(store, empty.rows)));
    if (garments.length !== empty.rows.length) throw new CorruptData(invalidMessage());
  } else {
    if (raw !== null && !Array.isArray(parsed?.chunks)) throw new CorruptData(invalidMessage());
    let count = 0;
    while (true) {
      const chunk = await store.getItem(CHUNK + count);
      if (chunk === null) break;
      const items = decode(chunk);
      if (!isGarmentArray(items)) throw new CorruptData(invalidMessage());
      garments.push(...items);
      obsolete.push(CHUNK + count);
      count++;
    }
    if (parsed?.chunks && count !== parsed.chunks.length) throw new CorruptData(invalidMessage());
    if (!count) {
      const legacy = await store.getItem(KEY_GARMENTS);
      if (legacy !== null) {
        const items = decode(legacy);
        if (!isGarmentArray(items)) throw new CorruptData(invalidMessage());
        garments.push(...items);
        obsolete.push(KEY_GARMENTS);
      }
    }
  }
  if (!raw && !obsolete.length) return empty;
  return commit(store, empty, { garments }, 'none', obsolete);
}

const queues = new WeakMap<PerItemStorage, Promise<void>>();

function enqueue<T>(store: PerItemStorage, action: () => Promise<T>): Promise<T> {
  const task = (queues.get(store) ?? Promise.resolve()).then(action);
  queues.set(
    store,
    task.then(
      () => undefined,
      () => undefined,
    ),
  );
  return task;
}

// Queue deletion behind pending writes, even when a damaged index cannot be read.
export function eraseLocalRows(
  store: PerItemStorage & {
    getAllKeys: () => Promise<readonly string[]>;
    multiRemove: (keys: string[]) => Promise<void>;
  },
) {
  return enqueue(store, async () => {
    const localKeys = (await store.getAllKeys()).filter((key) => key.startsWith('outfita.'));
    if (localKeys.length) await store.multiRemove(localKeys);
  });
}

export function createWardrobe(store: PerItemStorage) {
  let checked = false;
  function run<T>(action: (head: Head) => Promise<T>): Promise<T> {
    return enqueue(store, async () => {
      const head = await load(store);
      if (!checked && head.revision && store.getAllKeys) {
        const retained = keys(head);
        const all = await store.getAllKeys();
        await clean(
          store,
          all.filter(
            (key) =>
              (key.startsWith(PHOTO) || key.startsWith(REVISION) || key.startsWith(ITEM)) &&
              !retained.has(key),
          ),
        );
        checked = true;
      }
      return action(head);
    });
  }

  const garments = {
    list: () =>
      run((head) => readRows(store, head.rows)).catch((error) => {
        if (error instanceof CorruptData) return [];
        throw error;
      }),
    listMetadata: () => run((head) => readRows(store, head.rows, true)),
    getById: (id: string) =>
      run(
        async (head) =>
          (
            await readRows(
              store,
              head.rows.filter((row) => row.id === id),
            )
          )[0] ?? null,
      ),
    save: (garment: Garment) =>
      run(async (head) => {
        const next: (Row | Garment)[] = [...head.rows];
        const index = next.findIndex((row) => row.id === garment.id);
        next[index < 0 ? next.length : index] = garment;
        await commit(store, head, { garments: next }, 'daily');
      }),
    remove: (id: string) =>
      run(async (head) => {
        const next = head.rows.filter((row) => row.id !== id);
        if (next.length !== head.rows.length)
          await commit(store, head, { garments: next }, 'always');
      }),
  } satisfies GarmentRepository & { listMetadata(): Promise<readonly Omit<Garment, 'imageUri'>[]> };

  const outfits: OutfitRepository = {
    list: () => run(async (head) => head.outfits),
    getById: (id) => run(async (head) => head.outfits.find((o) => o.id === id) ?? null),
    save: (outfit) =>
      run(async (head) => {
        const next = [...head.outfits];
        const index = next.findIndex((o) => o.id === outfit.id);
        next[index < 0 ? next.length : index] = outfit;
        await commit(store, head, { outfits: next }, 'daily');
      }),
    remove: (id) =>
      run(async (head) => {
        const next = head.outfits.filter((o) => o.id !== id);
        if (next.length !== head.outfits.length)
          await commit(store, head, { outfits: next }, 'always');
      }),
  };

  async function backup(snapshot: Snapshot) {
    const items = await readRows(store, snapshot.rows);
    if (items.length !== snapshot.rows.length) throw new CorruptData(invalidMessage());
    return createBackup(items, snapshot.outfits);
  }

  return {
    garments,
    outfits,
    wear: (garmentIds: readonly string[], outfitId: string | null, now: number) =>
      run(async (head) => {
        const ids = new Set(garmentIds);
        const outfit = head.outfits.find((o) => o.id === outfitId);
        if (
          outfitId !== null &&
          (!outfit ||
            outfit.garmentIds.length !== ids.size ||
            !outfit.garmentIds.every((id) => ids.has(id)))
        ) {
          throw new Error(t('storage.outfitChanged'));
        }
        const selected = await readRows(
          store,
          head.rows.filter((row) => ids.has(row.id)),
        );
        if (
          !ids.size ||
          ids.size !== garmentIds.length ||
          selected.length !== ids.size ||
          selected.some((g) => g.inLaundry)
        ) {
          throw new Error(t('storage.itemsUnavailable'));
        }
        const updates = new Map(selected.map((g) => [g.id, markGarmentWorn(g, now)]));
        await commit(
          store,
          head,
          {
            garments: head.rows.map((row) => updates.get(row.id) ?? row),
            outfits: head.outfits.map((o) => (o.id === outfitId ? markOutfitWorn(o, now) : o)),
          },
          'daily',
        );
      }),
    undoWear: (time: number) =>
      run(async (head) => {
        const metadata = await readRows(store, head.rows, true);
        if (
          metadata.length !== head.rows.length ||
          latestUsage([...metadata, ...head.outfits])?.time !== time
        )
          throw new Error(t('storage.historyChanged'));
        const ids = new Set(
          metadata.filter((item) => item.lastWornAt === time).map((item) => item.id),
        );
        const affected = await readRows(
          store,
          head.rows.filter((row) => ids.has(row.id)),
        );
        if (affected.length !== ids.size) throw new CorruptData(invalidMessage());
        const updates = new Map(affected.map((item) => [item.id, withoutLastUsage(item, time)]));
        await commit(
          store,
          head,
          {
            garments: head.rows.map((row) => updates.get(row.id) ?? row),
            outfits: head.outfits.map((item) => withoutLastUsage(item, time)),
          },
          'daily',
        );
      }),
    exportBackup: () => run(backup),
    replaceGarments: (items: readonly Garment[]) =>
      run(async (head) => {
        await commit(store, head, { garments: items }, 'none');
      }),
    restore: (incoming: Backup) =>
      run(async (head) => {
        const result = parseBackup(JSON.stringify(incoming), { isGarmentArray, isOutfitArray });
        if (!result.ok) throw new Error(result.error);
        const current = await backup(head);
        const plan = planRestore(result.backup, current.garments, current.outfits);
        await commit(store, head, plan, 'always');
        return plan;
      }),
    versions: () => run(async (head) => head.versions.map((v) => v.timestamp)),
    recover: (timestamp: number) =>
      run(async (head) => {
        const version = head.versions.find((v) => v.timestamp === timestamp);
        if (!version) throw new Error(t('storage.snapshotUnavailable'));
        await backup(version);
        await commit(store, head, { garments: version.rows, outfits: version.outfits }, 'always');
      }),
  };
}

export function createPerItemGarmentRepository(store: PerItemStorage) {
  return createWardrobe(store).garments;
}

export function writePerItemGarments(store: PerItemStorage, garments: readonly Garment[]) {
  return createWardrobe(store).replaceGarments(garments);
}

export const wardrobe = createWardrobe(AsyncStorage);
export const perItemGarmentRepository = wardrobe.garments;
