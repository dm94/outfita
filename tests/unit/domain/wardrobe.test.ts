import {
  latestUsage,
  wornToday,
  costPerWear,
  dateKey,
  parsePrice,
  similarNames,
  togglePlan,
  usageCalendar,
  weekFrom,
} from '../../../src/domain/wardrobe';
import { isGarment, isOutfit } from '../../../src/data/storage/serializer';
import { eligibleGarments, recommend } from '../../../src/domain/recommendation';
import { DEFAULT_APP_SETTINGS, type Garment, type Outfit } from '../../../src/domain/types';
import {
  createGarmentFromDraft,
  markGarmentWorn,
  markOutfitWorn,
} from '../../../src/domain/validation';

const shirt = createGarmentFromDraft(
  {
    name: 'T-shirt',
    category: 't_shirt',
    imageUri: 'file:///t_shirt.jpg',
    colors: ['blue'],
    warmth: 1,
  },
  1,
);
const outfit: Outfit = {
  id: 'favorite',
  name: 'Favorite',
  favorite: true,
  garmentIds: [shirt.id],
  wearCount: 0,
  lastWornAt: null,
  createdAt: 1,
};

describe('wear history', () => {
  it('groups repeated wears by item and day across year boundaries', () => {
    const before = new Date(2026, 11, 31, 23, 59).getTime();
    const after = new Date(2027, 0, 1, 0, 1).getTime();
    const used = markGarmentWorn(markGarmentWorn(shirt, before), before + 1);
    expect(wornToday(used, before + 2)).toBe(true);
    expect(wornToday(used, after)).toBe(false);
    expect(usageCalendar([used]).get('2026-12-31')).toEqual(['T-shirt ×2']);
  });
  it('does not undo legacy entries without a reliable history', () => {
    expect(latestUsage([{ ...shirt, lastWornAt: 500, wearCount: 8 }])).toBeNull();
    expect(latestUsage([{ ...shirt, lastWornAt: 500, wornAt: [500], wearCount: 8 }])).toBeNull();
  });
  it('retains the last known wear without inventing timestamps', () => {
    const old = { ...shirt, priceCents: 1900, wearCount: 7, lastWornAt: 500 };
    const first = markGarmentWorn(old, 700);
    const second = markGarmentWorn(first, 850);
    expect(markGarmentWorn(shirt, 300).wornAt).toEqual([300]);
    expect(first.wornAt).toEqual([500, 700]);
    expect(second).toMatchObject({ wearCount: 9, wornAt: [500, 700, 850], priceCents: 1900 });
  });

  it('preserves planned dates and wear history when logging a wear', () => {
    const old = { ...outfit, plannedDates: ['2026-03-08'], wearCount: 3, lastWornAt: 450 };
    const first = markOutfitWorn(old, 600);
    const next = markOutfitWorn(first, 800);
    expect(markOutfitWorn(outfit, 250).wornAt).toEqual([250]);
    expect(first.wornAt).toEqual([450, 600]);
    expect(next).toMatchObject({
      wearCount: 5,
      wornAt: [450, 600, 800],
      plannedDates: old.plannedDates,
    });
  });
});

describe('record and backup compatibility', () => {
  it('accepts legacy records and new pricing, plan and laundry fields', () => {
    expect(isGarment(shirt)).toBe(true);
    expect(isOutfit(outfit)).toBe(true);
    expect(isGarment({ ...shirt, priceCents: null })).toBe(true);
    expect(isGarment({ ...markGarmentWorn(shirt, 5), priceCents: 0, inLaundry: true })).toBe(true);
    expect(isOutfit({ ...markOutfitWorn(outfit, 5), plannedDates: ['2028-02-29'] })).toBe(true);
  });

  it.each([
    { priceCents: -1 },
    { priceCents: 1.75 },
    { priceCents: 2 ** 53 },
    { priceCents: '100' },
    { inLaundry: 1 },
    { inLaundry: null },
  ])('rejects invalid fields %j', (invalid) => {
    expect(isGarment({ ...shirt, ...invalid })).toBe(false);
  });

  it.each([
    { wornAt: 'yesterday' },
    { wornAt: [3, '4'] },
    { wornAt: [Infinity] },
    { wornAt: [8640000000000001] },
  ])('rejects invalid wear history %j', (invalid) => {
    expect(isGarment({ ...shirt, ...invalid })).toBe(false);
    expect(isOutfit({ ...outfit, ...invalid })).toBe(false);
  });

  it.each(['tomorrow', '2026-2-2', '2026-02-29', '2026-13-01'])(
    'rejects invalid planned date %s',
    (day) => {
      expect(isOutfit({ ...outfit, plannedDates: [day] })).toBe(false);
    },
  );
});

describe('item availability', () => {
  const settings = DEFAULT_APP_SETTINGS;
  const weather = { temperatureC: 20 };
  const trousers: Garment = { ...shirt, id: 'p', category: 'pants' };
  const shoes: Garment = { ...shirt, id: 'z', category: 'shoes' };
  const suggest = (garments: Garment[]) =>
    recommend({ nowMs: 1000, weather, settings, garments, outfits: [outfit] });

  it('excludes laundry from saved and generated outfits until available again', () => {
    const dirty = [{ ...shirt, inLaundry: true }, trousers, shoes];
    expect(eligibleGarments(dirty, weather, settings)).toEqual([trousers, shoes]);
    expect(suggest(dirty)).toEqual([]);
    const clean = suggest([{ ...shirt, inLaundry: false }, trousers, shoes]);
    expect(clean.map((s) => s.source)).toEqual(['saved', 'generated']);
  });

  it('pairs a dress with shoes only when both are available', () => {
    const dress: Garment = { ...shirt, id: 'v', category: 'dress' };
    expect(suggest([dress, shoes])[0]?.garment).toEqual([dress, shoes]);
    expect(suggest([dress, { ...shoes, inLaundry: true }])).toEqual([]);
  });
});

describe('cost and similar items', () => {
  it('parses cents and distinguishes zero from an unset price', () => {
    expect(parsePrice(' 1,09 ')).toBe(109);
    expect(parsePrice('10.5')).toBe(1050);
    expect(parsePrice('0')).toBe(0);
    expect(parsePrice('')).toBeNull();
    for (const raw of ['200€', '-1', '1,234', '1e2']) expect(parsePrice(raw)).toBeUndefined();
    expect(costPerWear(1000, 3)).toBe('3.33 €/wear');
    expect(costPerWear(0, 1)).toBe('0.00 €/wear');
    expect(costPerWear(null, 1)).toBeNull();
    expect(costPerWear(500, 0)).toBeNull();
  });

  it('requires a matching category and a shared color', () => {
    const otherColor: Garment = { ...shirt, colors: ['yellow'], name: 'Amarilla' };
    const otherKind: Garment = { ...shirt, category: 'pants', name: 'Pants' };
    expect(
      similarNames([shirt, otherColor, otherKind], {
        colors: ['red', 'blue'],
        category: 't_shirt',
      }),
    ).toEqual([shirt.name]);
  });
});

describe('local calendar', () => {
  it('plans seven days across years and allows deselecting a date', () => {
    const week = weekFrom(new Date(2026, 11, 30, 23)).map(dateKey);
    expect(week).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
      '2027-01-04',
      '2027-01-05',
    ]);
    const planned = togglePlan(togglePlan(outfit, '2027-01-03'), '2026-12-31');
    expect(togglePlan(planned, '2027-01-03').plannedDates).toEqual(['2026-12-31']);
    expect(planned.plannedDates).toEqual(['2026-12-31', '2027-01-03']);
  });

  it('groups old and new wears by local date and skips unworn items', () => {
    const evening = new Date(2026, 11, 31, 23, 55).getTime();
    const morning = new Date(2027, 0, 1, 0, 5).getTime();
    const history = usageCalendar([
      shirt,
      { ...outfit, lastWornAt: evening },
      { ...shirt, wornAt: [evening, morning], lastWornAt: morning },
    ]);
    expect(history.get('2026-12-31')).toEqual([outfit.name, shirt.name]);
    expect(history.get('2027-01-01')).toEqual([shirt.name]);
  });
});
