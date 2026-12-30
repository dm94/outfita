import {
  computeWardrobeStats,
  countByCategory,
  isUnusedForDays,
  type Garment,
  type Outfit,
} from '../../../src/domain';

const DAY = 24 * 60 * 60 * 1000;

function garment(partial: Partial<Garment> & { id: string; name: string }): Garment {
  const now = 1_700_000_000_000;
  return {
    imageUri: 'data:image/jpeg;base64,AAAA',
    category: 't_shirt',
    tags: [],
    colors: ['black'],
    warmth: 1,
    wearCount: 0,
    lastWornAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

function outfit(partial: Partial<Outfit> & { id: string; name: string }): Outfit {
  return {
    garmentIds: ['g1'],
    favorite: false,
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1_700_000_000_000,
    ...partial,
  };
}

const NOW = 1_700_100_000_000;

describe('countByCategory', () => {
  it('initializes all categories to zero for an empty wardrobe', () => {
    const counts = countByCategory([]);
    expect(counts.t_shirt).toBe(0);
    expect(counts.coat).toBe(0);
    expect(Object.keys(counts).length).toBeGreaterThan(10);
  });

  it('counts items by category', () => {
    const counts = countByCategory([
      garment({ id: 'a', name: 'T1' }),
      garment({ id: 'b', name: 'T2', category: 'pants' }),
      garment({ id: 'c', name: 'T3', category: 'pants' }),
      garment({ id: 'd', name: 'T4', category: 'coat' }),
    ]);
    expect(counts.t_shirt).toBe(1);
    expect(counts.pants).toBe(2);
  });
});

describe('isUnusedForDays', () => {
  it('flags an item that has never been worn', () => {
    expect(isUnusedForDays(garment({ id: 'a', name: 'T' }), NOW, 60)).toBe(true);
  });

  it('flags items only after the configured number of days', () => {
    const g = garment({ id: 'a', name: 'T', lastWornAt: NOW - 30 * DAY });
    const old = garment({ id: 'b', name: 'T', lastWornAt: NOW - 61 * DAY });
    expect(isUnusedForDays(g, NOW, 60)).toBe(false);
    expect(isUnusedForDays(old, NOW, 60)).toBe(true);
  });

  it('respects the custom threshold', () => {
    const g = garment({ id: 'a', name: 'T', lastWornAt: NOW - 10 * DAY });
    expect(isUnusedForDays(g, NOW, 5)).toBe(true);
    expect(isUnusedForDays(g, NOW, 90)).toBe(false);
  });
});

describe('computeWardrobeStats', () => {
  const camisetaUsada = garment({
    id: 'a',
    name: 'Oversized white T-shirt',
    wearCount: 5,
    lastWornAt: NOW - 1 * DAY,
  });
  const camisetaNueva = garment({ id: 'b', name: 'Red T-shirt', wearCount: 0 });
  const pantalonOlvidado = garment({
    id: 'c',
    name: 'Beige chinos',
    category: 'pants',
    wearCount: 2,
    lastWornAt: NOW - 90 * DAY,
  });
  const coat = garment({
    id: 'd',
    name: 'Navy coat',
    category: 'coat',
    warmth: 3,
    colors: ['navy'],
    wearCount: 1,
    lastWornAt: NOW - 2 * DAY,
  });
  const conj1 = outfit({
    id: 'o1',
    name: 'Office outfit',
    favorite: true,
    wearCount: 7,
    lastWornAt: NOW - 3 * DAY,
  });
  const conj2 = outfit({ id: 'o2', name: 'Walk', wearCount: 3, lastWornAt: NOW - 5 * DAY });

  it('reports correct totals', () => {
    const s = computeWardrobeStats({
      garments: [camisetaUsada, camisetaNueva, pantalonOlvidado, coat],
      outfits: [conj1, conj2],
      nowMs: NOW,
      unusedDays: 60,
    });
    expect(s.totalGarments).toBe(4);
    expect(s.totalOutfits).toBe(2);
    expect(s.favoriteOutfits).toBe(1);
    expect(s.byCategory.t_shirt).toBe(2);
    expect(s.byCategory.pants).toBe(1);
    expect(s.byCategory.coat).toBe(1);
    expect(s.byCategory.skirt).toBe(0);
  });

  it('breaks wear count ties using the last wear date', () => {
    const s = computeWardrobeStats({
      garments: [camisetaNueva, camisetaUsada, pantalonOlvidado],
      outfits: [],
      nowMs: NOW,
      unusedDays: 60,
    });
    expect(s.mostWornGarments[0]?.id).toBe('a'); // 5 wears
    expect(s.leastWornGarments[0]?.id).toBe('b'); // 0 wears
  });

  it('detects unused garments using the threshold', () => {
    const s = computeWardrobeStats({
      garments: [camisetaUsada, camisetaNueva, pantalonOlvidado],
      outfits: [],
      nowMs: NOW,
      unusedDays: 60,
    });

    expect(s.unusedGarments.map((g) => g.id)).toEqual(['b', 'c']);
    const s10 = computeWardrobeStats({
      garments: [camisetaNueva, pantalonOlvidado],
      outfits: [],
      nowMs: NOW,
      unusedDays: 100,
    });
    expect(s10.unusedGarments.map((g) => g.id)).toEqual(['b']);
  });

  it('sorts recent items and frequently worn favorites first', () => {
    const s = computeWardrobeStats({
      garments: [pantalonOlvidado, camisetaUsada],
      outfits: [conj2, conj1],
      nowMs: NOW,
      unusedDays: 60,
    });
    expect(s.mostRecentlyWorn[0]?.id).toBe('a');
    expect(s.mostWornOutfits[0]?.id).toBe('o1');
    expect(s.mostWornOutfits[0]?.wearCount).toBe(7);
  });

  it('ranks outfits by wear count and uses favorites to break ties', () => {
    const stats = computeWardrobeStats({
      garments: [],
      outfits: [
        { ...conj2, wearCount: 8 },
        outfit({ id: 'o3', name: 'Dinner', wearCount: 7, lastWornAt: NOW }),
        conj1,
      ],
      nowMs: NOW,
      unusedDays: 60,
    });
    expect(stats.mostWornOutfits.map((o) => o.id)).toEqual(['o2', 'o1', 'o3']);
  });

  it('handles an empty wardrobe', () => {
    const s = computeWardrobeStats({ garments: [], outfits: [], nowMs: NOW, unusedDays: 60 });
    expect(s.totalGarments).toBe(0);
    expect(s.mostWornGarments).toEqual([]);
    expect(s.mostWornOutfits).toEqual([]);
  });
});
