// Public surface of the design system theme module.
export { ThemeContext, ThemeProvider } from './ThemeContext';
export type { ThemeContextValue, ThemeProviderProps } from './ThemeContext';
export { useTheme } from './useTheme';

export {
  LIGHT_COLORS,
  DARK_COLORS,
  TYPOGRAPHY,
  SPACING,
  RADIUS,
  LIGHT_SHADOWS,
  DARK_SHADOWS,
  makeTheme,
} from './tokens';
export type {
  Theme,
  ThemeMode,
  ColorTokens,
  TypographyTokens,
  SpacingTokens,
  RadiusTokens,
  ShadowTokens,
} from './tokens';

export { DEFAULT_PREFERENCES, isPreferences, mergePreferences } from './preferences';
export type { Language, Preferences, WeightUnit } from './preferences';
