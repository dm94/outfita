import type { Garment, GarmentDraft, Outfit } from '../../../src/domain/types';
import {
  createGarmentFromDraft,
  markOutfitWorn,
  validateOutfit,
} from '../../../src/domain/validation';

function makeGarment(patch: Partial<GarmentDraft> = {}): Garment {
  return createGarmentFromDraft(
    {
      name: 'Navy pants',
      imageUri: 'file:///tmp/img.jpg',
      category: 'pants',
      tags: ['casual'],
      colors: ['navy'],
      warmth: 1,
      ...patch,
    },
    1_730_000_000_000,
  );
}

describe('validateOutfit', () => {
  it('accepts an outfit with existing items', () => {
    const g1 = makeGarment({ name: 'White T-shirt' });
    const g2 = makeGarment();
    const good: Outfit = {
      id: g1.id,
      name: 'Full casual outfit',
      garmentIds: [g1.id, g2.id],
      favorite: true,
      wearCount: 0,
      lastWornAt: null,
      createdAt: 1,
    };
    expect(validateOutfit(good, [g1.id, g2.id]).valid).toBe(true);
  });

  it('rejects outfits with missing or empty items', () => {
    const g = makeGarment();
    const base: Outfit = {
      id: g.id,
      name: 'Test',
      garmentIds: [g.id],
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      createdAt: 1,
    };

    expect(validateOutfit({ ...base, garmentIds: [] }, [g.id]).valid).toBe(false);
    const missing = validateOutfit(base, ['otro-id-distinto']);
    expect(missing.valid).toBe(false);
    expect(missing.issues.map((i) => i.field)).toContain('garmentIds');
  });

  it('rejects duplicate garment IDs', () => {
    const g = makeGarment();
    const outfit: Outfit = {
      id: g.id,
      name: 'Duplicado',
      garmentIds: [g.id, g.id],
      favorite: false,
      wearCount: 0,
      lastWornAt: null,
      createdAt: 1,
    };
    const result = validateOutfit(outfit, [g.id]);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.message)).toContain('Duplicate IDs');
  });

  it('rejects a non-boolean favorite flag', () => {
    const g = makeGarment();
    expect(
      validateOutfit(
        {
          id: g.id,
          name: 'X',
          garmentIds: [g.id],
          favorite: 1 as never,
          wearCount: 0,
          lastWornAt: null,
          createdAt: 1,
        },
        [g.id],
      ).valid,
    ).toBe(false);
  });
});

describe('markOutfitWorn', () => {
  it('updates wearCount and lastWornAt without mutation', () => {
    const g = makeGarment();
    const outfit: Outfit = {
      id: g.id,
      name: 'Favorite',
      garmentIds: [g.id],
      favorite: true,
      wearCount: 2,
      lastWornAt: null,
      createdAt: 1,
    };
    const used = markOutfitWorn(outfit, 5_000);
    expect(used.wearCount).toBe(3);
    expect(used.lastWornAt).toBe(5_000);
    expect(outfit.wearCount).toBe(2);
  });
});
