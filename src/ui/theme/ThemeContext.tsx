// The provider holds the *resolved* theme (always light or dark — never
// 'system') plus the user's manual override.

// The system appearance is read via `useColorScheme()` from react-native. When
// the user override is 'system' (the default), the resolved theme follows it.
// When the override is 'light' or 'dark', the resolved theme is fixed.

import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { makeTheme, type Theme, type ThemeMode } from './tokens';
import {
  DEFAULT_PREFERENCES,
  isPreferences,
  mergePreferences,
  type Preferences,
  type WeightUnit,
} from './preferences';
import { repositories } from '../../data/repositories/repositoryFactory';
import type { PreferencesRepository } from '../../data/repositories/preferencesRepository';
import { setActiveLanguage, detectDeviceLanguage, type Language } from '../../i18n';

export interface ThemeContextValue {
  /** Concrete tokens (always light or dark). */
  readonly theme: Theme;
  /** Raw user preferences (themeMode may be 'system'). */
  readonly preferences: Preferences;
  /** True until the persisted preferences have been loaded once. */
  readonly isLoading: boolean;
  /** Update the manual theme override; persists to storage. */
  setThemeMode(mode: ThemeMode): void;
  /** Update the weight unit; persists to storage. */
  setWeightUnit(unit: WeightUnit): void;
  /** Update the app language; persists to storage. */
  setLanguage(language: Language): void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  readonly children: ReactNode;
  /**
   * Optional injection point for tests: lets us use an in-memory repository
   * without touching AsyncStorage. In production, defaults to the singleton
   * from the data layer.
   */
  readonly preferencesRepository?: PreferencesRepository;
  /** Override the system appearance (test-only). */
  readonly systemAppearance?: 'light' | 'dark';
}

/** Resolve 'system' preference + OS appearance to a concrete light/dark mode. */
function resolveMode(prefs: Preferences, system: 'light' | 'dark'): 'light' | 'dark' {
  return prefs.themeMode === 'light' || prefs.themeMode === 'dark' ? prefs.themeMode : system;
}

export function ThemeProvider({
  children,
  preferencesRepository,
  systemAppearance,
}: ThemeProviderProps): React.JSX.Element {
  const repo = preferencesRepository ?? repositories.preferencesRepository;
  const systemScheme = useColorScheme();
  const effectiveSystem: 'light' | 'dark' =
    systemAppearance ?? (systemScheme === 'dark' ? 'dark' : 'light');

  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);

  useLayoutEffect(() => setActiveLanguage(preferences.language), [preferences.language]);

  // Load persisted preferences exactly once.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const stored = await repo.getPreferences();
        if (!cancelled) {
          if (stored !== null && isPreferences(stored)) {
            setPreferences(stored);
          } else {
            setPreferences({ ...DEFAULT_PREFERENCES, language: detectDeviceLanguage() });
          }
        }
      } catch {
        if (!cancelled) {
          setPreferences({ ...DEFAULT_PREFERENCES, language: detectDeviceLanguage() });
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repo]);

  const updatePreferences = useCallback(
    (patch: Partial<Preferences>) => {
      setPreferences((prev) => {
        const next = mergePreferences({ ...prev, ...patch });
        // Fire-and-forget: a failed write is not fatal; the next change will retry.
        void repo.savePreferences(next).catch(() => undefined);
        return next;
      });
    },
    [repo],
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => updatePreferences({ themeMode: mode }),
    [updatePreferences],
  );

  const setWeightUnit = useCallback(
    (unit: WeightUnit) => updatePreferences({ weightUnit: unit }),
    [updatePreferences],
  );

  const setLanguage = useCallback(
    (language: Language) => updatePreferences({ language }),
    [updatePreferences],
  );

  const resolved = resolveMode(preferences, effectiveSystem);
  const theme = useMemo(() => makeTheme(resolved), [resolved]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, preferences, isLoading, setThemeMode, setWeightUnit, setLanguage }),
    [theme, preferences, isLoading, setThemeMode, setWeightUnit, setLanguage],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
