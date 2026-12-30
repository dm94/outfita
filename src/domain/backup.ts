import { readWardrobeField } from './legacyGarments';
import type { Garment, Outfit } from './types';
import { t } from '../i18n';

export const BACKUP_SCHEMA = 'outfita.backup.v2' as const;

export interface Backup {
  readonly schema: typeof BACKUP_SCHEMA;

  readonly exportedAt: number;
  readonly garments: readonly Garment[];
  readonly outfits: readonly Outfit[];
}

export function createBackup(garments: readonly Garment[], outfits: readonly Outfit[]): Backup {
  return {
    schema: BACKUP_SCHEMA,
    exportedAt: Date.now(),
    garments: [...garments],
    outfits: [...outfits],
  };
}

export type ParseBackupResult =
  | { readonly ok: true; readonly backup: Backup }
  | { readonly ok: false; readonly error: string };

export interface BackupGuards {
  readonly isGarmentArray: (v: unknown) => v is readonly Garment[];
  readonly isOutfitArray: (v: unknown) => v is readonly Outfit[];
}

export function parseBackup(raw: string, guards: BackupGuards): ParseBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw, readWardrobeField);
  } catch (err) {
    return { ok: false, error: t('backup.invalidJson', { message: (err as Error).message }) };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: t('backup.notBackup') };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== BACKUP_SCHEMA && obj.schema !== 'outfita.backup.v1') {
    return { ok: false, error: t('backup.unsupportedVersion') };
  }
  if (!guards.isGarmentArray(obj.garments)) {
    return { ok: false, error: t('backup.invalidGarments') };
  }
  if (!guards.isOutfitArray(obj.outfits)) {
    return { ok: false, error: t('backup.invalidOutfits') };
  }
  for (const items of [obj.garments, obj.outfits]) {
    if (new Set(items.map((item) => item.id)).size !== items.length) {
      return { ok: false, error: t('backup.duplicateIds') };
    }
  }
  const exportedAt = obj.exportedAt;
  if (typeof exportedAt !== 'number' || !Number.isFinite(exportedAt)) {
    return { ok: false, error: t('backup.invalidDate') };
  }
  return {
    ok: true,
    backup: {
      schema: BACKUP_SCHEMA,
      exportedAt,
      garments: obj.garments,
      outfits: obj.outfits,
    },
  };
}

export interface RestorePlan {
  readonly garments: readonly Garment[];
  readonly outfits: readonly Outfit[];

  readonly garmentIdsToRemove: readonly string[];

  readonly outfitIdsToRemove: readonly string[];
}

export function planRestore(
  backup: Backup,
  currentGarments: readonly Garment[],
  currentOutfits: readonly Outfit[],
): RestorePlan {
  const incomingGarmentIds = new Set(backup.garments.map((g) => g.id));
  const validOutfits = backup.outfits.filter((o) =>
    o.garmentIds.every((id) => incomingGarmentIds.has(id)),
  );
  const incomingOutfitIds = new Set(validOutfits.map((o) => o.id));
  return {
    garments: backup.garments,
    outfits: validOutfits,
    garmentIdsToRemove: currentGarments
      .map((g) => g.id)
      .filter((id) => !incomingGarmentIds.has(id)),
    outfitIdsToRemove: currentOutfits.map((o) => o.id).filter((id) => !incomingOutfitIds.has(id)),
  };
}
