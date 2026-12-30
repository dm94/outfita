// Source of truth: docs/design/00-design-system.md
// Tokens are plain objects; they carry no React context — only ThemeContext
// wraps them and exposes a typed `theme` object to components.

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ColorTokens {
  readonly bg: string;
  readonly surface: string;
  readonly onBg: string;
  readonly onBgMuted: string;
  readonly onBgFaint: string;
  readonly primary: string;
  readonly onPrimary: string;
  readonly primarySoft: string;
  readonly onPrimarySoft: string;
  readonly danger: string;
  readonly onDanger: string;
  readonly dangerSoft: string;
  readonly onDangerSoft: string;
  readonly accent: string;
  readonly onAccent: string;
  readonly accentSoft: string;
  readonly onAccentSoft: string;
  readonly outline: string;
  readonly skeleton: string;
  readonly scrim: string;
}

export const LIGHT_COLORS: ColorTokens = {
  bg: '#FAFAF7',
  surface: '#FFFFFF',
  onBg: '#1A1C1A',
  onBgMuted: '#52565B',
  onBgFaint: '#6B7280',
  primary: '#1B7A4A',
  onPrimary: '#FFFFFF',
  primarySoft: '#D9F0E3',
  onPrimarySoft: '#0F5433',
  danger: '#B3261E',
  onDanger: '#FFFFFF',
  dangerSoft: '#FBE9E7',
  onDangerSoft: '#8C1D18',
  accent: '#B45309',
  onAccent: '#FFFFFF',
  accentSoft: '#FFF3E0',
  onAccentSoft: '#7C3E00',
  outline: '#D5D9D5',
  skeleton: '#E5E7E3',
  scrim: 'rgba(0, 0, 0, 0.45)',
} as const;

export const DARK_COLORS: ColorTokens = {
  bg: '#121412',
  surface: '#1E211E',
  onBg: '#F1F3F1',
  onBgMuted: '#B9BFC0',
  onBgFaint: '#9AA1A2',
  primary: '#4CC38A',
  onPrimary: '#0B2416',
  primarySoft: '#1C3527',
  onPrimarySoft: '#9BE0BC',
  danger: '#F2B8B5',
  onDanger: '#3B0907',
  dangerSoft: '#3A1D1B',
  onDangerSoft: '#F2B8B5',
  accent: '#FFB74D',
  onAccent: '#2E1A00',
  accentSoft: '#33270F',
  onAccentSoft: '#FFD9A0',
  outline: '#3A3E3A',
  skeleton: '#262926',
  scrim: 'rgba(0, 0, 0, 0.6)',
} as const;

export interface TypographyTokens {
  readonly display: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '700';
  };
  readonly h1: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '700';
  };
  readonly h2: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
  readonly h3: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
  readonly body: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '400';
  };
  readonly bodyStrong: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
  readonly label: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '500';
  };
  readonly caption: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '400';
  };
  readonly numeric: {
    readonly fontSize: number;
    readonly lineHeight: number;
    readonly fontWeight: '600';
  };
}

export const TYPOGRAPHY: TypographyTokens = {
  display: { fontSize: 64, lineHeight: 68, fontWeight: '700' },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  h3: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  numeric: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
} as const;

export interface SpacingTokens {
  readonly 1: number;
  readonly 2: number;
  readonly 3: number;
  readonly 4: number;
  readonly 5: number;
  readonly 6: number;
  readonly 7: number;
  readonly 8: number;
}

export const SPACING: SpacingTokens = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
  7: 40,
  8: 48,
} as const;

export interface RadiusTokens {
  readonly sm: number;
  readonly md: number;
  readonly lg: number;
  readonly pill: number;
}

export const RADIUS: RadiusTokens = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export interface ShadowTokens {
  readonly 0: {
    readonly shadowColor: string;
    readonly shadowOffset: { readonly width: number; readonly height: number };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 1: {
    readonly shadowColor: string;
    readonly shadowOffset: { readonly width: number; readonly height: number };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 2: {
    readonly shadowColor: string;
    readonly shadowOffset: { readonly width: number; readonly height: number };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
  readonly 3: {
    readonly shadowColor: string;
    readonly shadowOffset: { readonly width: number; readonly height: number };
    readonly shadowOpacity: number;
    readonly shadowRadius: number;
    readonly elevation: number;
  };
}

function makeShadows(opacity: number): Omit<ShadowTokens, 0> {
  return {
    1: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: opacity,
      shadowRadius: 3,
      elevation: 2,
    },
    2: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: opacity,
      shadowRadius: 12,
      elevation: 4,
    },
    3: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: opacity,
      shadowRadius: 24,
      elevation: 8,
    },
  };
}

export const LIGHT_SHADOWS: ShadowTokens = {
  0: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  ...makeShadows(0.12),
} as const;

export const DARK_SHADOWS: ShadowTokens = {
  0: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  ...makeShadows(0.24),
} as const;

export interface Theme {
  readonly mode: ThemeMode;
  readonly colors: ColorTokens;
  readonly typography: TypographyTokens;
  readonly spacing: SpacingTokens;
  readonly radius: RadiusTokens;
  readonly shadows: ShadowTokens;
}

export function makeTheme(mode: 'light' | 'dark'): Theme {
  return {
    mode,
    colors: mode === 'light' ? LIGHT_COLORS : DARK_COLORS,
    typography: TYPOGRAPHY,
    spacing: SPACING,
    radius: RADIUS,
    shadows: mode === 'light' ? LIGHT_SHADOWS : DARK_SHADOWS,
  };
}
