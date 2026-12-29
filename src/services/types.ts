import type { GarmentCategory, GarmentColor } from '../domain/types';

export interface VisionSuggestion {
  readonly name: string;

  readonly category: GarmentCategory;

  readonly tags: readonly string[];

  readonly colors: readonly GarmentColor[];

  readonly warmth: number | null;
}

export interface AiOutfitSuggestion {
  readonly title: string;

  readonly items: readonly string[];

  readonly reason: string;
}
