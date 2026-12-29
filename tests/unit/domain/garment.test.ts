import {
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
  type Garment,
  type GarmentDraft,
} from '../../../src/domain/types';
import {
  createGarmentFromDraft,
  markGarmentWorn,
  validateGarment,
  validateGarmentDraft,
} from '../../../src/domain/validation';
import { UUID_V4_REGEX } from '../../../src/domain/ids';

function makeDraft(patch: Partial<GarmentDraft> = {}): GarmentDraft {
  return {
    name: 'Oversized white T-shirt',
    imageUri: 'file:///tmp/img.jpg',
    category: 't_shirt',
    tags: ['casual'],
    colors: ['white'],
    warmth: 0,
    ...patch,
  };
}

describe('validateGarmentDraft', () => {
  it('accepts a valid draft', () => {
    expect(validateGarmentDraft(makeDraft()).valid).toBe(true);
  });

  it('requires a name and a photo', () => {
    const noName = validateGarmentDraft(makeDraft({ name: '' }));
    expect(noName.valid).toBe(false);
    expect(noName.issues.map((i) => i.field)).toContain('name');

    const noImage = validateGarmentDraft(makeDraft({ imageUri: '' }));
    expect(noImage.valid).toBe(false);
    expect(noImage.issues.map((i) => i.field)).toContain('imageUri');
  });

  it('rejects unknown categories and colors', () => {
    const badCategory = validateGarmentDraft(makeDraft({ category: 'matrix' as never }));
    expect(badCategory.valid).toBe(false);

    const badColors = validateGarmentDraft(makeDraft({ colors: ['gold' as never] }));
    expect(badColors.valid).toBe(false);
  });

  it('rejects invalid warmth', () => {
    expect(validateGarmentDraft(makeDraft({ warmth: 4 as never })).valid).toBe(false);
  });
});

describe('createGarmentFromDraft', () => {
  it('creates a UUID and initializes warmth and wear count', () => {
    const now = 1_730_000_000_000;
    const g = createGarmentFromDraft(makeDraft(), now);
    expect(g.id).toMatch(UUID_V4_REGEX);
    expect(g.category).toBe('t_shirt');
    expect(g.warmth).toBe(0);
    expect(g.tags).toEqual(['casual']);
    expect(g.colors).toEqual(['white']);
    expect(g.wearCount).toBe(0);
    expect(g.lastWornAt).toBeNull();
    expect(g.createdAt).toBe(now);
    expect(g.updatedAt).toBe(now);
  });
});

describe('validateGarment', () => {
  it('accepts a valid item', () => {
    const g = createGarmentFromDraft(makeDraft());
    expect(validateGarment(g).valid).toBe(true);
  });

  it('rejects each invalid field', () => {
    const base = createGarmentFromDraft(makeDraft());
    const broken: Garment = { ...base, colors: [] };
    expect(validateGarment(broken).valid).toBe(false);
    expect(validateGarment({ ...base, wearCount: -1 }).valid).toBe(false);
    expect(validateGarment({ ...base, lastWornAt: Number.NaN }).valid).toBe(false);
    expect(validateGarment({ ...base, lastWornAt: 1_730_000_000_000 }).valid).toBe(true);
  });

  it('includes draft values in the exported enums', () => {
    expect(GARMENT_CATEGORIES).toContain('t_shirt');
    expect(GARMENT_COLORS).toContain('white');
  });
});

describe('markGarmentWorn', () => {
  it('increments wearCount and sets lastWornAt', () => {
    const base = createGarmentFromDraft(makeDraft());
    const t = 1_740_000_000_000;
    const used = markGarmentWorn(base, t);
    expect(used.wearCount).toBe(1);
    expect(used.lastWornAt).toBe(t);
    expect(used.updatedAt).toBe(t);

    expect(base.wearCount).toBe(0);
    expect(base.lastWornAt).toBeNull();
  });
});
