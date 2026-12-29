import {
  GARMENT_CATEGORIES,
  type Garment as FullGarment,
  type GarmentCategory,
  type Outfit,
} from './types';

type Garment = Omit<FullGarment, 'imageUri'>;

export const DEFAULT_UNUSED_DAYS = 60;

const TOP_N = 5;

export function countByCategory(
  garments: readonly Garment[],
): Readonly<Record<GarmentCategory, number>> {
  const counts = Object.fromEntries(GARMENT_CATEGORIES.map((c) => [c, 0])) as Record<
    GarmentCategory,
    number
  >;
  for (const g of garments) {
    counts[g.category] += 1;
  }
  return counts;
}

export function isUnusedForDays(g: Garment, nowMs: number, unusedDays: number): boolean {
  if (g.lastWornAt === null) return true;
  const thresholdMs = unusedDays * 24 * 60 * 60 * 1000;
  return nowMs - g.lastWornAt > thresholdMs;
}

function byMostWorn(a: Garment, b: Garment): number {
  if (b.wearCount !== a.wearCount) return b.wearCount - a.wearCount;
  return (b.lastWornAt ?? 0) - (a.lastWornAt ?? 0);
}

function byLeastWorn(a: Garment, b: Garment): number {
  return byMostWorn(b, a);
}

export interface WardrobeStats {
  readonly totalGarments: number;

  readonly byCategory: Readonly<Record<GarmentCategory, number>>;

  readonly totalOutfits: number;
  readonly favoriteOutfits: number;

  readonly mostWornGarments: readonly Garment[];

  readonly leastWornGarments: readonly Garment[];

  readonly mostRecentlyWorn: readonly Garment[];

  readonly unusedGarments: readonly Garment[];

  readonly mostWornOutfits: readonly Outfit[];
}

export interface StatsInput {
  readonly garments: readonly Garment[];
  readonly outfits: readonly Outfit[];

  readonly nowMs: number;

  readonly unusedDays: number;
}

export function computeWardrobeStats(input: StatsInput): WardrobeStats {
  const { garments, outfits, nowMs, unusedDays } = input;

  const mostWornGarments = [...garments].sort(byMostWorn).slice(0, TOP_N);
  const leastWornGarments = [...garments].sort(byLeastWorn).slice(0, TOP_N);
  const mostRecentlyWorn = garments
    .filter((g) => g.lastWornAt !== null)
    .sort((a, b) => (b.lastWornAt ?? 0) - (a.lastWornAt ?? 0))
    .slice(0, TOP_N);
  const unusedGarments = garments
    .filter((g) => isUnusedForDays(g, nowMs, unusedDays))
    .sort((a, b) => (a.lastWornAt ?? 0) - (b.lastWornAt ?? 0))
    .slice(0, TOP_N);

  const mostWornOutfits = [...outfits]
    .sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      if (b.wearCount !== a.wearCount) return b.wearCount - a.wearCount;
      return (b.lastWornAt ?? 0) - (a.lastWornAt ?? 0);
    })
    .slice(0, TOP_N);

  return {
    totalGarments: garments.length,
    byCategory: countByCategory(garments),
    totalOutfits: outfits.length,
    favoriteOutfits: outfits.filter((o) => o.favorite).length,
    mostWornGarments,
    leastWornGarments,
    mostRecentlyWorn,
    unusedGarments,
    mostWornOutfits,
  };
}
