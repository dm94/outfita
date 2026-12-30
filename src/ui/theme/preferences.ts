// The persistence shape lives in `src/data/repositories/types.ts` so the data
// layer can implement it without depending on UI code. This module adds the UI
// helpers: defaults, type guard, and a safe merge that falls back to defaults
// when keys are missing.

import type {
  Language,
  Preferences,
  WeightUnit,
} from '../../data/repositories/preferencesRepository';
import type { ThemeMode } from './tokens';

export type { Language, Preferences, WeightUnit };

export const DEFAULT_PREFERENCES: Preferences = {
  themeMode: 'system',
  weightUnit: 'kg',
  language: 'en',
} as const;

export function isPreferences(value: unknown): value is Preferences {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const okMode = v.themeMode === 'light' || v.themeMode === 'dark' || v.themeMode === 'system';
  const okUnit = v.weightUnit === 'kg' || v.weightUnit === 'lb';
  const okLanguage = v.language === 'en' || v.language === 'es';
  return okMode && okUnit && okLanguage;
}

/**
 * Merge a partial patch over the existing preferences, falling back to
 * DEFAULT_PREFERENCES for any missing key. Used by ThemeProvider to apply
 * single-field updates without losing the rest of the state.
 */
export function mergePreferences(patch: Partial<Preferences>): Preferences {
  return {
    themeMode: (patch.themeMode ?? DEFAULT_PREFERENCES.themeMode) as ThemeMode,
    weightUnit: (patch.weightUnit ?? DEFAULT_PREFERENCES.weightUnit) as WeightUnit,
    language: (patch.language ?? DEFAULT_PREFERENCES.language) as Language,
  };
}
