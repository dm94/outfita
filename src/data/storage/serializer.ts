import { readWardrobeField } from '../../domain/legacyGarments';

import type {
  AppSettings,
  Garment,
  GarmentCategory,
  GarmentColor,
  GarmentWarmth,
  Outfit,
} from '../../domain/types';
import { GARMENT_CATEGORIES, GARMENT_COLORS, GARMENT_WARMTH } from '../../domain/types';
import { isV1Key } from './keys';

export type SerializedResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

export function encode<T>(value: T): string {
  return JSON.stringify(value);
}

export function decode<T>(
  raw: string | null | undefined,
  validate: (input: unknown) => input is T,
): SerializedResult<T> {
  if (raw === null || raw === undefined) {
    return { ok: false, error: 'empty' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw, readWardrobeField);
  } catch (err) {
    return { ok: false, error: `parse:${(err as Error).message}` };
  }
  if (!validate(parsed)) {
    return { ok: false, error: 'schema' };
  }
  return { ok: true, value: parsed };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isStringArray(v: unknown): v is readonly string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

export function isGarment(v: unknown): v is Garment {
  return (
    isObject(v) && typeof v.imageUri === 'string' && v.imageUri.length > 0 && isGarmentMetadata(v)
  );
}

export function isGarmentMetadata(v: unknown): v is Omit<Garment, 'imageUri'> {
  if (!isObject(v)) return false;
  if (typeof v.id !== 'string' || v.id.length === 0) return false;
  if (typeof v.name !== 'string' || v.name.length === 0) return false;
  if (v.inLaundry !== undefined && typeof v.inLaundry !== 'boolean') return false;
  if (v.priceCents != null && (!Number.isSafeInteger(v.priceCents) || (v.priceCents as number) < 0))
    return false;
  if (!(GARMENT_CATEGORIES as readonly string[]).includes(v.category as GarmentCategory)) {
    return false;
  }
  if (!isStringArray(v.tags)) return false;
  if (!Array.isArray(v.colors) || (v.colors as unknown[]).length === 0) return false;
  if (
    (v.colors as unknown[]).some(
      (c) => !(GARMENT_COLORS as readonly string[]).includes(c as GarmentColor),
    )
  ) {
    return false;
  }
  if (!(GARMENT_WARMTH as readonly number[]).includes(v.warmth as GarmentWarmth)) return false;
  if (
    v.wornAt !== undefined &&
    (!Array.isArray(v.wornAt) ||
      !v.wornAt.every((t) => isFiniteNumber(t) && Math.abs(t) <= 8640000000000000))
  )
    return false;
  if (!Number.isInteger(v.wearCount) || (v.wearCount as number) < 0) return false;
  if (v.lastWornAt !== null && !isFiniteNumber(v.lastWornAt)) return false;
  if (!isFiniteNumber(v.createdAt) || !isFiniteNumber(v.updatedAt)) return false;
  return true;
}

export function isGarmentArray(v: unknown): v is readonly Garment[] {
  return Array.isArray(v) && v.every(isGarment);
}

export function isOutfit(v: unknown): v is Outfit {
  if (!isObject(v)) return false;
  if (typeof v.id !== 'string' || v.id.length === 0) return false;
  if (typeof v.name !== 'string' || v.name.length === 0) return false;
  if (!isStringArray(v.garmentIds)) return false;
  if ((v.garmentIds as readonly string[]).length === 0) return false;
  if (
    v.plannedDates !== undefined &&
    (!isStringArray(v.plannedDates) ||
      !v.plannedDates.every(
        (day) =>
          /^\d{4}-\d{2}-\d{2}$/.test(day) &&
          Number.isFinite(Date.parse(day)) &&
          new Date(day).toISOString().slice(0, 10) === day,
      ))
  )
    return false;
  if (typeof v.favorite !== 'boolean') return false;
  if (
    v.wornAt !== undefined &&
    (!Array.isArray(v.wornAt) ||
      !v.wornAt.every((t) => isFiniteNumber(t) && Math.abs(t) <= 8640000000000000))
  )
    return false;
  if (!Number.isInteger(v.wearCount) || (v.wearCount as number) < 0) return false;
  if (v.lastWornAt !== null && !isFiniteNumber(v.lastWornAt)) return false;
  if (!isFiniteNumber(v.createdAt)) return false;
  return true;
}

export function isOutfitArray(v: unknown): v is readonly Outfit[] {
  return Array.isArray(v) && v.every(isOutfit);
}

export function isAppSettings(v: unknown): v is AppSettings {
  if (!isObject(v)) return false;
  if (!isFiniteNumber(v.coldMaxC)) return false;
  if (!isFiniteNumber(v.hotMinC)) return false;
  const baseUrl = v.visionBaseUrl;
  if (baseUrl !== undefined && typeof baseUrl !== 'string') return false;
  const model = v.visionModel;
  if (model !== undefined && typeof model !== 'string') return false;
  const apiKey = v.visionApiKey;
  if (apiKey !== undefined && typeof apiKey !== 'string') return false;
  const lat = v.latitude;
  if (lat !== undefined && lat !== null && !(isFiniteNumber(lat) && lat >= -90 && lat <= 90)) {
    return false;
  }
  const lon = v.longitude;
  if (lon !== undefined && lon !== null && !(isFiniteNumber(lon) && lon >= -180 && lon <= 180)) {
    return false;
  }
  return true;
}

export { isV1Key };
