import { dateKey } from './wardrobe';
import type { Garment, Outfit, WeatherCondition, AppSettings } from './types';

export type ThermalFeel = 'cold' | 'mild' | 'hot';

export function thermalFeel(w: WeatherCondition, s: AppSettings): ThermalFeel {
  if (w.temperatureC < s.coldMaxC) return 'cold';
  if (w.temperatureC > s.hotMinC) return 'hot';
  return 'mild';
}

const WARMTH_RANGE: Record<ThermalFeel, readonly [number, number]> = {
  cold: [2, 3],
  mild: [0, 2],
  hot: [0, 1],
};

export function warmthRangeFor(feel: ThermalFeel): readonly [number, number] {
  return WARMTH_RANGE[feel];
}

function structuralGroup(g: Garment): 'top' | 'bottom' | 'outer' | 'footwear' | 'dress' | 'other' {
  switch (g.category) {
    case 't_shirt':
    case 'shirt':
    case 'sweater':
    case 'sweatshirt':
      return 'top';
    case 'pants':
    case 'shorts':
    case 'skirt':
      return 'bottom';
    case 'dress':
      return 'dress';
    case 'coat':
    case 'jacket':
      return 'outer';
    case 'shoes':
    case 'sneakers':
    case 'boots':
      return 'footwear';
    default:
      return 'other';
  }
}

function rotationScore(g: Garment): number {
  if (g.lastWornAt === null) return Number.MAX_SAFE_INTEGER;
  return -g.lastWornAt;
}

export function eligibleGarments(
  garments: readonly Garment[],
  weather: WeatherCondition,
  settings: AppSettings,
): readonly Garment[] {
  const [minW, maxW] = warmthRangeFor(thermalFeel(weather, settings));
  return garments.filter((g) => !g.inLaundry && g.warmth >= minW && g.warmth <= maxW);
}

/** Generated suggestion. */
export interface Suggestion {
  readonly source: 'saved' | 'generated';

  readonly name: string;

  readonly outfitId: string | null;

  readonly garment: readonly Garment[];

  readonly score: number;
  readonly favorite: boolean;
  readonly plannedToday: boolean;
}

export interface RecommendInput {
  readonly nowMs: number;
  readonly weather: WeatherCondition;
  readonly settings: AppSettings;
  readonly garments: readonly Garment[];

  readonly outfits: readonly Outfit[];

  readonly limit?: number;
}

export function recommend(input: RecommendInput): readonly Suggestion[] {
  const { weather, settings, garments, outfits } = input;
  const limit = Math.max(0, input.limit ?? 8);
  const today = dateKey(new Date(input.nowMs));
  const seen = new Set<string>();
  const isNewCombination = (items: readonly Garment[]) => {
    const key = JSON.stringify(items.map((item) => item.id).sort());
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };

  const feel = thermalFeel(weather, settings);
  const [minW, maxW] = warmthRangeFor(feel);
  const fitsTemp = (g: Garment): boolean => !g.inLaundry && g.warmth >= minW && g.warmth <= maxW;

  const byId = new Map(garments.map((g) => [g.id, g]));
  const suggestions: Suggestion[] = [];

  const validSaved = outfits
    .filter((o) => o.garmentIds.length > 0 && o.garmentIds.every((id) => byId.has(id)))
    .map((o) => {
      const parts = o.garmentIds.map((id) => byId.get(id) as Garment);
      return { outfit: o, parts, plannedToday: o.plannedDates?.includes(today) ?? false };
    })

    .filter(({ parts }) => parts.every(fitsTemp));

  validSaved.sort((a, b) => {
    if (a.plannedToday !== b.plannedToday) return a.plannedToday ? -1 : 1;
    if (a.outfit.favorite !== b.outfit.favorite) return a.outfit.favorite ? -1 : 1;
    const la = a.outfit.lastWornAt ?? Number.MIN_SAFE_INTEGER;
    const lb = b.outfit.lastWornAt ?? Number.MIN_SAFE_INTEGER;
    return la - lb;
  });

  for (const { outfit, parts, plannedToday } of validSaved) {
    if (suggestions.length >= limit) break;
    if (!isNewCombination(parts)) continue;
    suggestions.push({
      source: 'saved',
      favorite: outfit.favorite,
      plannedToday,
      name: outfit.name,
      outfitId: outfit.id,
      garment: parts,
      score: outfit.favorite ? 1000 : 700,
    });
  }

  const apt = garments.filter(fitsTemp);
  const tops = apt.filter((g) => structuralGroup(g) === 'top');
  const bottoms = apt.filter((g) => structuralGroup(g) === 'bottom');
  const dresses = apt.filter((g) => structuralGroup(g) === 'dress');
  const footwear = apt.filter((g) => structuralGroup(g) === 'footwear');

  const sortRotation = (xs: readonly Garment[]): readonly Garment[] =>
    [...xs].sort((a, b) => rotationScore(b) - rotationScore(a) || a.name.localeCompare(b.name));

  const topsByRotation = sortRotation(tops);
  const bottomsByRotation = sortRotation(bottoms);
  const dressesByRotation = sortRotation(dresses);
  const footwearByRotation = sortRotation(footwear);

  const generated: Suggestion[] = [];

  const push = (parts: readonly Garment[]): void => {
    const shoe = footwearByRotation[0];
    if (shoe === undefined || parts.length === 0) return;
    const all = [...parts, shoe];
    if (!isNewCombination(all)) return;

    const score = 500 - all.reduce((acc, g) => acc + (g.lastWornAt === null ? 0 : 5), 0);
    generated.push({
      source: 'generated',
      favorite: false,
      plannedToday: false,
      name: all.map((g) => g.name).join(' + '),
      outfitId: null,
      garment: all,
      score,
    });
  };

  if (dressesByRotation.length > 0) {
    const dress = dressesByRotation[0];
    if (dress !== undefined) push([dress]);
  }
  if (topsByRotation.length > 0 && bottomsByRotation.length > 0) {
    const top0: Garment | undefined = topsByRotation[0];
    const bottom0: Garment | undefined = bottomsByRotation[0];
    if (top0 !== undefined && bottom0 !== undefined) {
      const pushPair = (a: Garment, b: Garment): void => {
        push([a, b]);
      };
      pushPair(top0, bottom0);

      const top1 = topsByRotation[1];
      const bottom1 = bottomsByRotation[1];
      if (top1 !== undefined && bottom0 !== undefined) pushPair(top1, bottom0);
      if (bottom1 !== undefined && top0 !== undefined) pushPair(top0, bottom1);
    }
  }

  const kept = generated
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(0, limit - suggestions.length));

  return [...suggestions, ...kept].slice(0, limit);
}
