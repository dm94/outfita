import {
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
  type GarmentCategory,
  type GarmentColor,
  type GarmentWarmth,
} from '../../domain';
import type { TFunction } from '../../i18n';

export const CATEGORY_KEY: Record<GarmentCategory, `category.${GarmentCategory}`> = {
  t_shirt: 'category.t_shirt',
  shirt: 'category.shirt',
  sweater: 'category.sweater',
  pants: 'category.pants',
  shorts: 'category.shorts',
  skirt: 'category.skirt',
  dress: 'category.dress',
  coat: 'category.coat',
  jacket: 'category.jacket',
  sweatshirt: 'category.sweatshirt',
  shoes: 'category.shoes',
  sneakers: 'category.sneakers',
  boots: 'category.boots',
  accessory: 'category.accessory',
};

export function categoryLabel(t: TFunction, category: GarmentCategory): string {
  return t(CATEGORY_KEY[category]);
}

export function categoryOptions(t: TFunction) {
  return GARMENT_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(t, c) }));
}

export const COLOR_KEY: Record<GarmentColor, `color.${GarmentColor}`> = {
  black: 'color.black',
  white: 'color.white',
  gray: 'color.gray',
  blue: 'color.blue',
  navy: 'color.navy',
  red: 'color.red',
  green: 'color.green',
  yellow: 'color.yellow',
  orange: 'color.orange',
  pink: 'color.pink',
  purple: 'color.purple',
  brown: 'color.brown',
  beige: 'color.beige',
};

export function colorLabel(t: TFunction, color: GarmentColor): string {
  return t(COLOR_KEY[color]);
}

export function colorOptions(t: TFunction) {
  return GARMENT_COLORS.map((c) => ({ value: c, label: colorLabel(t, c) }));
}

export const COLOR_HEX: Record<GarmentColor, readonly [string, string]> = {
  black: ['#1F2222', '#2C2F2F'],
  white: ['#F5F5F0', '#EDEDE8'],
  gray: ['#9AA3A8', '#7C8489'],
  blue: ['#2563EB', '#3B82F6'],
  navy: ['#1E3A5F', '#27496D'],
  red: ['#DC2626', '#EF4444'],
  green: ['#1B7A4A', '#4CC38A'],
  yellow: ['#EAB308', '#FACC15'],
  orange: ['#EA580C', '#FB923C'],
  pink: ['#EC4899', '#F472B6'],
  purple: ['#7C3AED', '#A78BFA'],
  brown: ['#8B5E3C', '#A97C50'],
  beige: ['#D8C7A9', '#D8C7A9'],
};

export function colorSwatch(color: GarmentColor, mode: 'light' | 'dark' | 'system'): string {
  return COLOR_HEX[color][mode === 'dark' ? 1 : 0];
}

export const WARMTH_KEY: Record<GarmentWarmth, `warmth.${GarmentWarmth}`> = {
  0: 'warmth.0',
  1: 'warmth.1',
  2: 'warmth.2',
  3: 'warmth.3',
};

export function warmthLabel(t: TFunction, warmth: GarmentWarmth): string {
  return t(WARMTH_KEY[warmth]);
}

export function warmthOptions(t: TFunction) {
  return [0, 1, 2, 3].map((w) => ({
    value: w as GarmentWarmth,
    label: warmthLabel(t, w as GarmentWarmth),
  }));
}

export function colorsLabel(t: TFunction, colors: readonly GarmentColor[]): string {
  return colors.map((c) => colorLabel(t, c)).join(' · ');
}
