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

export function validateGarment(g: Garment): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  if (typeof g.id !== 'string' || !UUID_V4_REGEX.test(g.id)) {
    issues.push({ field: 'id', message: 'A valid UUID v4 is required' });
  }
  if (typeof g.name !== 'string' || g.name.trim().length === 0) {
    issues.push({ field: 'name', message: 'Enter a name' });
  }
  if (typeof g.imageUri !== 'string' || g.imageUri.length === 0) {
    issues.push({ field: 'imageUri', message: 'Choose a photo' });
  }
  if (!(GARMENT_CATEGORIES as readonly string[]).includes(g.category)) {
    issues.push({ field: 'category', message: 'Unknown category' });
  }
  if (!Array.isArray(g.tags)) {
    issues.push({ field: 'tags', message: 'Tags must be an array' });
  } else {
    g.tags.forEach((t) => {
      if (typeof t !== 'string' || t.trim().length === 0) {
        issues.push({ field: 'tags', message: 'Tags cannot be empty' });
      }
    });
  }
  if (!Array.isArray(g.colors) || g.colors.length === 0) {
    issues.push({ field: 'colors', message: 'Choose at least one color' });
  } else if (g.colors.some((c) => !(GARMENT_COLORS as readonly string[]).includes(c))) {
    issues.push({ field: 'colors', message: 'Unknown color' });
  }
  if (!(GARMENT_WARMTH as readonly number[]).includes(g.warmth)) {
    issues.push({ field: 'warmth', message: 'Warmth must be between 0 and 3' });
  }
  if (!Number.isInteger(g.wearCount) || g.wearCount < 0) {
    issues.push({ field: 'wearCount', message: 'Wear count must be nonnegative' });
  }
  if (g.lastWornAt !== null && !Number.isFinite(g.lastWornAt)) {
    issues.push({ field: 'lastWornAt', message: 'Invalid last worn date' });
  }
  if (!Number.isFinite(g.createdAt) || !Number.isFinite(g.updatedAt)) {
    issues.push({ field: 'timestamps', message: 'Timestamps are required' });
  }

  return { valid: issues.length === 0, issues };
}

export function validateGarmentDraft(d: GarmentDraft): ValidationResult {
  const issues: { field: string; message: string }[] = [];

  if (typeof d.name !== 'string' || d.name.trim().length === 0) {
    issues.push({ field: 'name', message: 'Enter a name' });
  }
  if (typeof d.imageUri !== 'string' || d.imageUri.length === 0) {
    issues.push({ field: 'imageUri', message: 'Choose a photo' });
  }
  if (!(GARMENT_CATEGORIES as readonly string[]).includes(d.category)) {
    issues.push({ field: 'category', message: 'Choose a category' });
  }
  if (
    d.colors !== undefined &&
    (d.colors.length === 0 ||
      d.colors.some((c) => !(GARMENT_COLORS as readonly string[]).includes(c)))
  ) {
    issues.push({ field: 'colors', message: 'Invalid colors' });
  }
  if (d.warmth !== undefined && !(GARMENT_WARMTH as readonly number[]).includes(d.warmth)) {
    issues.push({ field: 'warmth', message: 'Warmth must be between 0 and 3' });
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
    issues.push({ field: 'id', message: 'A valid UUID v4 is required' });
  }
  if (typeof o.name !== 'string' || o.name.trim().length === 0) {
    issues.push({ field: 'name', message: 'Enter a name' });
  }
  if (!Array.isArray(o.garmentIds) || o.garmentIds.length === 0) {
    issues.push({ field: 'garmentIds', message: 'Select at least one item' });
  } else if (new Set(o.garmentIds).size !== o.garmentIds.length) {
    issues.push({ field: 'garmentIds', message: 'Duplicate IDs' });
  } else {
    const known = new Set(knownGarmentIds);
    const missing = o.garmentIds.filter((i) => !known.has(i));
    if (missing.length > 0) {
      issues.push({ field: 'garmentIds', message: `Missing items: ${missing.join(', ')}` });
    }
  }
  if (typeof o.favorite !== 'boolean') {
    issues.push({ field: 'favorite', message: 'Favorite must be a boolean' });
  }
  if (!Number.isInteger(o.wearCount) || o.wearCount < 0) {
    issues.push({ field: 'wearCount', message: 'Wear count must be nonnegative' });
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
    issues.push({ field: 'coldMaxC', message: 'Cold threshold must be between -40 and 45 °C' });
  }
  if (!ok(s.hotMinC)) {
    issues.push({ field: 'hotMinC', message: 'Heat threshold must be between -40 and 45 °C' });
  }
  if (ok(s.coldMaxC) && ok(s.hotMinC) && s.coldMaxC >= s.hotMinC) {
    issues.push({ field: 'thresholds', message: 'Cold threshold must be below heat threshold' });
  }

  const lat = (s as Partial<AppSettings>).latitude;
  if (lat !== undefined && lat !== null && !(Number.isFinite(lat) && lat >= -90 && lat <= 90)) {
    issues.push({ field: 'latitude', message: 'Latitude must be between -90 and 90' });
  }
  const lon = (s as Partial<AppSettings>).longitude;
  if (lon !== undefined && lon !== null && !(Number.isFinite(lon) && lon >= -180 && lon <= 180)) {
    issues.push({ field: 'longitude', message: 'Longitude must be between -180 and 180' });
  }
  if ((lat == null) !== (lon == null))
    issues.push({
      field: 'latitude',
      message: 'Enter both coordinates or leave both blank.',
    });
  const unused = (s as Partial<AppSettings>).unusedDaysThreshold;
  if (unused !== undefined && (!Number.isInteger(unused) || unused < 1 || unused > 365)) {
    issues.push({
      field: 'unusedDaysThreshold',
      message: 'Enter a whole number between 1 and 365',
    });
  }

  return { valid: issues.length === 0, issues };
}

export function mergeSettingsWithDefaults(
  partial: Partial<AppSettings> | null | undefined,
): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...partial };
}
