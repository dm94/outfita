import type { Garment, Outfit } from '../../src/domain/types';
import { createGarmentFromDraft } from '../../src/domain/validation';
import {
  decode,
  encode,
  isAppSettings,
  isGarment,
  isGarmentArray,
  isOutfit,
  isOutfitArray,
} from '../../src/data/storage/serializer';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';

describe('isGarment / isGarmentArray', () => {
  const valid = (): Garment =>
    createGarmentFromDraft(
      {
        name: 'White T-shirt',
        imageUri: 'file:///img.jpg',
        category: 't_shirt',
        tags: ['casual'],
        colors: ['white'],
        warmth: 1,
      },
      1_730_000_000_000,
    );

  it('round-trips valid data', () => {
    const g = valid();
    expect(isGarment(g)).toBe(true);
    expect(isGarmentArray([g])).toBe(true);
    expect(decode(encode([g]), isGarmentArray)).toEqual({ ok: true, value: [g] });
  });

  const rejects = (patch: Record<string, unknown>): void => {
    const bad = { ...valid(), ...patch } as unknown;
    expect(isGarment(bad)).toBe(false);
  };

  it('rejects malformed records', () => {
    rejects({ id: '' });
    rejects({ name: '' });
    rejects({ imageUri: '' });
    rejects({ category: 'unknown_value' });
    rejects({ colors: [] });
    rejects({ colors: ['gold'] });
    rejects({ warmth: 5 });
    rejects({ wearCount: -1 });
    rejects({ lastWornAt: 'invalid' });
    rejects({ createdAt: 'invalid' });
    expect(isGarmentArray('no-array')).toBe(false);
    expect(decode('{"no-json', isGarmentArray).ok).toBe(false);
  });

  it('accepts null and finite timestamps but rejects NaN and text', () => {
    expect(isGarment({ ...valid(), lastWornAt: null })).toBe(true);
    expect(isGarment({ ...valid(), lastWornAt: 123 })).toBe(true);
    expect(isGarment({ ...valid(), lastWornAt: Number.NaN })).toBe(false);
  });
});

describe('isOutfit / isOutfitArray', () => {
  const valid = (): Outfit => ({
    id: '6dd5b6b4-2f8b-4a36-9540-2cb7fbf24b6f',
    name: 'Casual',
    garmentIds: ['a'],
    favorite: false,
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1,
  });

  it('round-trips valid data', () => {
    const o = valid();
    expect(isOutfit(o)).toBe(true);
    expect(isOutfitArray([o])).toBe(true);
    expect(decode(encode([o]), isOutfitArray)).toEqual({ ok: true, value: [o] });
  });

  it('rejects malformed records', () => {
    const reject = (patch: Record<string, unknown>): unknown => ({
      ...valid(),
      ...patch,
    });
    expect(isOutfit(reject({ name: '' }))).toBe(false);
    expect(isOutfit(reject({ garmentIds: [] }))).toBe(false);
    expect(isOutfit(reject({ favorite: 'si' }))).toBe(false);
    expect(isOutfit(reject({ wearCount: -2 }))).toBe(false);
    expect(isOutfitArray([1, 2])).toBe(false);
  });
});

describe('isAppSettings', () => {
  it('round-trips default settings', () => {
    expect(isAppSettings(DEFAULT_APP_SETTINGS)).toBe(true);
    expect(decode(encode(DEFAULT_APP_SETTINGS), isAppSettings)).toEqual({
      ok: true,
      value: DEFAULT_APP_SETTINGS,
    });
  });

  it('rejects non-numeric thresholds', () => {
    expect(isAppSettings({ coldMaxC: 'a', hotMinC: 25 })).toBe(false);
    expect(isAppSettings({ coldMaxC: 10 })).toBe(false);
  });
});
