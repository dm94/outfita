import { DEFAULT_APP_SETTINGS, type Garment, type Outfit } from '../../../src/domain/types';
import { recommend, thermalFeel, warmthRangeFor } from '../../../src/domain/recommendation';

const NOW = 1_800_000_000_000;

let seq = 0;
function garment(patch: {
  category: Garment['category'];
  warmth?: Garment['warmth'];
  lastWornAt?: number | null;
  name?: string;
  wearCount?: number;
}): Garment {
  seq += 1;
  return {
    id: `g-${seq}`,
    name: patch.name ?? `Garment ${seq}`,
    imageUri: `file:///img/${seq}.jpg`,
    category: patch.category,
    tags: [],
    colors: ['black'],
    warmth: patch.warmth ?? 1,
    wearCount: patch.wearCount ?? 0,
    lastWornAt: patch.lastWornAt ?? null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function outfit(patch: {
  id: string;
  name: string;
  garmentIds: readonly string[];
  favorite?: boolean;
  lastWornAt?: number | null;
}): Outfit {
  return {
    id: patch.id,
    name: patch.name,
    garmentIds: patch.garmentIds,
    favorite: patch.favorite ?? false,
    wearCount: 0,
    lastWornAt: patch.lastWornAt ?? null,
    createdAt: NOW,
  };
}

describe('thermalFeel / warmthRangeFor', () => {
  it('classifies temperature using the configured thresholds', () => {
    expect(thermalFeel({ temperatureC: 5 }, DEFAULT_APP_SETTINGS)).toBe('cold');
    expect(thermalFeel({ temperatureC: 15 }, DEFAULT_APP_SETTINGS)).toBe('mild');
    expect(thermalFeel({ temperatureC: 30 }, DEFAULT_APP_SETTINGS)).toBe('hot');
  });

  it('maps each temperature band to a warmth range', () => {
    expect(warmthRangeFor('cold')).toEqual([2, 3]);
    expect(warmthRangeFor('mild')).toEqual([0, 2]);
    expect(warmthRangeFor('hot')).toEqual([0, 1]);
  });
});

describe('recommend', () => {
  it('returns no suggestions for an empty wardrobe', () => {
    const result = recommend({
      nowMs: NOW,
      weather: { temperatureC: 15 },
      settings: DEFAULT_APP_SETTINGS,
      garments: [],
      outfits: [],
    });
    expect(result).toEqual([]);
  });

  it('prioritizes available favorites that match the weather', () => {
    const tee = garment({ category: 't_shirt', warmth: 1 });
    const pants = garment({ category: 'pants', warmth: 1 });
    const coat = garment({ category: 'coat', warmth: 3 });
    const favSaved = outfit({
      id: 'o-fav',
      name: 'Summer favorite',
      garmentIds: [tee.id, pants.id],
      favorite: true,
    });
    const notFits = outfit({
      id: 'o-winter',
      name: 'Winter coat in summer',
      garmentIds: [coat.id],
    });

    const result = recommend({
      nowMs: NOW,
      weather: { temperatureC: 30 },
      settings: DEFAULT_APP_SETTINGS,
      garments: [tee, pants, coat],
      outfits: [notFits, favSaved],
    });

    expect(result[0]?.source).toBe('saved');
    expect(result[0]?.name).toBe('Summer favorite');

    expect(result[0]?.outfitId).toBe('o-fav');

    expect(result.some((s) => s.name === 'Winter coat in summer')).toBe(false);
  });

  it('rotates tops, bottoms and shoes starting with the least recently worn', () => {
    const fresh1 = garment({ category: 't_shirt', name: 'New T-shirt', warmth: 1 });
    const fresh2 = garment({ category: 'pants', name: 'New pants', warmth: 1 });
    const wornTee = garment({
      category: 't_shirt',
      name: 'Used T-shirt',
      warmth: 1,
      lastWornAt: NOW - 1000,
    });
    const pants = garment({
      category: 'pants',
      name: 'Used pants',
      warmth: 1,
      lastWornAt: NOW - 2000,
    });
    const shoes = garment({ category: 'sneakers', name: 'Zapatillas', warmth: 1 });

    const result = recommend({
      nowMs: NOW,
      weather: { temperatureC: 15 },
      settings: DEFAULT_APP_SETTINGS,
      garments: [wornTee, fresh1, pants, fresh2, shoes],
      outfits: [],
    });

    const generated = result.filter((s) => s.source === 'generated');
    expect(generated.length).toBeGreaterThan(0);

    const first = generated[0];
    expect(first?.garment.map((g) => g.name)).toContain('New T-shirt');
    expect(first?.garment.map((g) => g.name)).toContain('New pants');
    expect(first?.garment.map((g) => g.name)).toContain('Zapatillas');
  });

  it('excludes light clothing in cold weather', () => {
    const tee = garment({ category: 't_shirt', warmth: 0 });
    const coat = garment({ category: 'coat', warmth: 3 });
    const boots = garment({ category: 'boots', warmth: 2 });

    const result = recommend({
      nowMs: NOW,
      weather: { temperatureC: 2 },
      settings: DEFAULT_APP_SETTINGS,
      garments: [tee, coat, boots],
      outfits: [],
    });

    expect(result.filter((s) => s.source === 'generated')).toEqual([]);
  });

  it('respects the suggestion limit', () => {
    const garments = [
      garment({ category: 't_shirt' }),
      garment({ category: 'pants' }),
      garment({ category: 'sneakers' }),
    ];
    const result = recommend({
      nowMs: NOW,
      weather: { temperatureC: 15 },
      settings: DEFAULT_APP_SETTINGS,
      garments,
      outfits: [],
      limit: 1,
    });
    expect(result.length).toBe(1);
  });
});

describe('overlapping outfits and plans', () => {
  const top = garment({ category: 't_shirt' });
  const bottom = garment({ category: 'pants' });
  const shoe = garment({ category: 'sneakers' });
  const saved = outfit({
    id: '1',
    name: 'Walk',
    favorite: true,
    garmentIds: [shoe.id, bottom.id, top.id],
  });
  const planned = {
    ...outfit({ id: '2', name: 'Everyday', garmentIds: [top.id, bottom.id] }),
    plannedDates: ['2026-12-29'],
  };
  const request = {
    garments: [top, bottom, shoe],
    outfits: [saved, planned],
    nowMs: new Date(2026, 11, 29, 12).getTime(),
    settings: DEFAULT_APP_SETTINGS,
    weather: { temperatureC: 20 },
  };
  it('prioritizes the daily plan and avoids repeating a favorite', () => {
    expect(recommend(request).map((s) => s.name)).toEqual(['Everyday', 'Walk']);
  });
  it('excludes laundry even when planned', () => {
    expect(
      recommend({ ...request, garments: [{ ...top, inLaundry: true }, bottom, shoe] }),
    ).toEqual([]);
  });
  it('applies the limit after deduplication and prioritizes favorites on other days', () => {
    const copy = { ...saved, id: '3', name: 'Copy' };
    expect(
      recommend({
        ...request,
        nowMs: new Date(2026, 11, 30, 12).getTime(),
        outfits: [planned, saved, copy],
        limit: 2,
      }).map((s) => s.name),
    ).toEqual(['Walk', 'Everyday']);
  });
});
