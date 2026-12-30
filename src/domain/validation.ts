import {
  DEFAULT_APP_SETTINGS,
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
  GARMENT_WARMTH,
  type AppSettings,
  type Garment,
  type GarmentDraft,
  type Outfit,
  type ValidationResult,
} from './types';
import { newId, UUID_V4_REGEX } from './ids';
import { t } from '../i18n';

export function validateGarment(g: Garment): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  if (typeof g.id !== 'string' || !UUID_V4_REGEX.test(g.id)) {
    issues.push({ field: 'id', message: t('validation.uuid') });
  }
  if (typeof g.name !== 'string' || g.name.trim().length === 0) {
    issues.push({ field: 'name', message: t('validation.name') });
  }
  if (typeof g.imageUri !== 'string' || g.imageUri.length === 0) {
    issues.push({ field: 'imageUri', message: t('validation.photo') });
  }
  if (!(GARMENT_CATEGORIES as readonly string[]).includes(g.category)) {
    issues.push({ field: 'category', message: t('validation.categoryUnknown') });
  }
  if (!Array.isArray(g.tags)) {
    issues.push({ field: 'tags', message: t('validation.tagsArray') });
  } else {
    g.tags.forEach((tag) => {
      if (typeof tag !== 'string' || tag.trim().length === 0) {
        issues.push({ field: 'tags', message: t('validation.tagsEmpty') });
      }
    });
  }
  if (!Array.isArray(g.colors) || g.colors.length === 0) {
    issues.push({ field: 'colors', message: t('validation.colors') });
  } else if (g.colors.some((c) => !(GARMENT_COLORS as readonly string[]).includes(c))) {
    issues.push({ field: 'colors', message: t('validation.colorUnknown') });
  }
  if (!(GARMENT_WARMTH as readonly number[]).includes(g.warmth)) {
    issues.push({ field: 'warmth', message: t('validation.warmth') });
  }
  if (!Number.isInteger(g.wearCount) || g.wearCount < 0) {
    issues.push({ field: 'wearCount', message: t('validation.wearCount') });
  }
  if (g.lastWornAt !== null && !Number.isFinite(g.lastWornAt)) {
    issues.push({ field: 'lastWornAt', message: t('validation.lastWorn') });
  }
  if (!Number.isFinite(g.createdAt) || !Number.isFinite(g.updatedAt)) {
    issues.push({ field: 'timestamps', message: t('validation.timestamps') });
  }

  return { valid: issues.length === 0, issues };
}

export function validateGarmentDraft(d: GarmentDraft): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  if (typeof d.name !== 'string' || d.name.trim().length === 0) {
    issues.push({ field: 'name', message: t('validation.name') });
  }
  if (typeof d.imageUri !== 'string' || d.imageUri.length === 0) {
    issues.push({ field: 'imageUri', message: t('validation.photo') });
  }
  if (!(GARMENT_CATEGORIES as readonly string[]).includes(d.category)) {
    issues.push({ field: 'category', message: t('validation.category') });
  }
  if (
    d.colors !== undefined &&
    (d.colors.length === 0 ||
      d.colors.some((c) => !(GARMENT_COLORS as readonly string[]).includes(c)))
  ) {
    issues.push({ field: 'colors', message: t('validation.colorsInvalid') });
  }
  if (d.warmth !== undefined && !(GARMENT_WARMTH as readonly number[]).includes(d.warmth)) {
    issues.push({ field: 'warmth', message: t('validation.warmth') });
  }

  return { valid: issues.length === 0, issues };
}

export function createGarmentFromDraft(draft: GarmentDraft, nowMs: number = Date.now()): Garment {
  return {
    id: newId(),
    name: draft.name.trim(),
    imageUri: draft.imageUri,
    category: draft.category,
    tags: draft.tags ?? [],
    colors: draft.colors ?? [],
    warmth: draft.warmth ?? 1,
    wearCount: 0,
    lastWornAt: null,
    createdAt: nowMs,
    updatedAt: nowMs,
  };
}

export function markGarmentWorn(g: Garment, nowMs: number): Garment {
  return {
    ...g,
    wearCount: g.wearCount + 1,
    wornAt: [...(g.wornAt ?? (g.lastWornAt === null ? [] : [g.lastWornAt])), nowMs],
    lastWornAt: nowMs,
    updatedAt: nowMs,
  };
}

export function validateOutfit(
  o: Outfit,
  knownGarmentIds: readonly string[] = [],
): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  if (typeof o.id !== 'string' || !UUID_V4_REGEX.test(o.id)) {
    issues.push({ field: 'id', message: t('validation.uuid') });
  }
  if (typeof o.name !== 'string' || o.name.trim().length === 0) {
    issues.push({ field: 'name', message: t('validation.name') });
  }
  if (!Array.isArray(o.garmentIds) || o.garmentIds.length === 0) {
    issues.push({ field: 'garmentIds', message: t('validation.selectItem') });
  } else if (new Set(o.garmentIds).size !== o.garmentIds.length) {
    issues.push({ field: 'garmentIds', message: t('validation.duplicateIds') });
  } else {
    const known = new Set(knownGarmentIds);
    const missing = o.garmentIds.filter((i) => !known.has(i));
    if (missing.length > 0) {
      issues.push({
        field: 'garmentIds',
        message: t('validation.missingItems', { items: missing.join(', ') }),
      });
    }
  }
  if (typeof o.favorite !== 'boolean') {
    issues.push({ field: 'favorite', message: t('validation.favoriteBoolean') });
  }
  if (!Number.isInteger(o.wearCount) || o.wearCount < 0) {
    issues.push({ field: 'wearCount', message: t('validation.wearCount') });
  }

  return { valid: issues.length === 0, issues };
}

export function markOutfitWorn(o: Outfit, nowMs: number): Outfit {
  return {
    ...o,
    wearCount: o.wearCount + 1,
    wornAt: [...(o.wornAt ?? (o.lastWornAt === null ? [] : [o.lastWornAt])), nowMs],
    lastWornAt: nowMs,
  };
}

export function validateSettings(s: AppSettings): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  const ok = (v: number) => Number.isFinite(v) && v > -40 && v < 45;
  if (!ok(s.coldMaxC)) {
    issues.push({ field: 'coldMaxC', message: t('validation.coldRange') });
  }
  if (!ok(s.hotMinC)) {
    issues.push({ field: 'hotMinC', message: t('validation.hotRange') });
  }
  if (ok(s.coldMaxC) && ok(s.hotMinC) && s.coldMaxC >= s.hotMinC) {
    issues.push({ field: 'thresholds', message: t('validation.thresholds') });
  }

  const lat = (s as Partial<AppSettings>).latitude;
  if (lat !== undefined && lat !== null && !(Number.isFinite(lat) && lat >= -90 && lat <= 90)) {
    issues.push({ field: 'latitude', message: t('validation.latitudeRange') });
  }
  const lon = (s as Partial<AppSettings>).longitude;
  if (lon !== undefined && lon !== null && !(Number.isFinite(lon) && lon >= -180 && lon <= 180)) {
    issues.push({ field: 'longitude', message: t('validation.longitudeRange') });
  }
  if ((lat == null) !== (lon == null))
    issues.push({
      field: 'latitude',
      message: t('validation.bothCoords'),
    });
  const unused = (s as Partial<AppSettings>).unusedDaysThreshold;
  if (unused !== undefined && (!Number.isInteger(unused) || unused < 1 || unused > 365)) {
    issues.push({
      field: 'unusedDaysThreshold',
      message: t('validation.unusedDays'),
    });
  }

  return { valid: issues.length === 0, issues };
}

export function mergeSettingsWithDefaults(
  partial: Partial<AppSettings> | null | undefined,
): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...partial };
}
