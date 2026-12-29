import {
  createBackup,
  parseBackup,
  planRestore,
  BACKUP_SCHEMA,
  type BackupGuards,
} from '../../src/domain/backup';
import { isGarmentArray, isOutfitArray } from '../../src/data/storage/serializer';
import type { Garment, Outfit } from '../../src/domain/types';

const guards: BackupGuards = { isGarmentArray, isOutfitArray };

function garment(partial: Partial<Garment> & { id: string }): Garment {
  return {
    name: `P ${partial.id}`,
    imageUri: 'file:///test.jpg',
    category: 't_shirt',
    tags: [],
    colors: ['blue'],
    warmth: 1,
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1000,
    updatedAt: 1000,
    ...partial,
  } as Garment;
}

function outfit(partial: Partial<Outfit> & { id: string; garmentIds: string[] }): Outfit {
  return {
    name: `C ${partial.id}`,
    favorite: false,
    wearCount: 0,
    lastWornAt: null,
    createdAt: 1000,
    ...partial,
  } as Outfit;
}

describe('wardrobe backups', () => {
  const base: Garment[] = [garment({ id: 'g1' }), garment({ id: 'g2' })];
  const baseOutfits: Outfit[] = [outfit({ id: 'o1', garmentIds: ['g1'] })];

  test('imports v1 values without translating user data', () => {
    const raw = {
      ...createBackup(base, baseOutfits),
      schema: 'outfita.backup.v1',
      garments: [
        { ...base[0], name: 'camisa', tags: ['azul'], category: 'camisa', colors: ['azul_marino'] },
      ],
    };
    const parsed = parseBackup(JSON.stringify(raw), guards);
    expect(parsed).toMatchObject({
      ok: true,
      backup: {
        schema: 'outfita.backup.v2',
        garments: [
          { id: 'g1', name: 'camisa', tags: ['azul'], category: 'shirt', colors: ['navy'] },
        ],
        outfits: [{ garmentIds: ['g1'] }],
      },
    });
  });

  test('round-trips an exported wardrobe', () => {
    const backup = createBackup(base, baseOutfits);
    const parsed = parseBackup(JSON.stringify(backup), guards);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.schema).toBe(BACKUP_SCHEMA);
      expect(parsed.backup.garments).toHaveLength(2);
      expect(parsed.backup.outfits).toHaveLength(1);
      expect(parsed.backup.garments[0]?.id).toBe('g1');
    }
  });

  test('rejects malformed JSON and unknown schemas', () => {
    expect(parseBackup('no-json', guards).ok).toBe(false);
    expect(parseBackup('{"schema":"other.app.v9"}', guards).ok).toBe(false);
    const bad = { schema: BACKUP_SCHEMA, exportedAt: 1, garments: 'no', outfits: [] };
    expect(parseBackup(JSON.stringify(bad), guards).ok).toBe(false);
  });

  test('rejects duplicate garment and outfit IDs', () => {
    const garments = createBackup([...base, garment({ id: 'g1', name: 'Other' })], baseOutfits);
    const outfits = createBackup(base, [...baseOutfits, outfit({ id: 'o1', garmentIds: ['g2'] })]);
    expect(parseBackup(JSON.stringify(garments), guards).ok).toBe(false);
    expect(parseBackup(JSON.stringify(outfits), guards).ok).toBe(false);
  });

  test('removes absent records and skips outfits with missing items', () => {
    const backup = createBackup(
      [base[0] as Garment],
      [outfit({ id: 'o9', garmentIds: ['g1'] }), outfit({ id: 'oH', garmentIds: ['g999'] })],
    );
    const plan = planRestore(backup, base, baseOutfits);
    expect(plan.garments.map((g) => g.id)).toEqual(['g1']);
    expect(plan.garmentIdsToRemove).toEqual(['g2']);
    expect(plan.outfits).toHaveLength(1);
    expect(plan.outfits[0]?.id).toBe('o9');
    expect(plan.outfitIdsToRemove).toEqual(['o1']);
  });
});
