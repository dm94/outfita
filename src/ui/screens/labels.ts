import {
  GARMENT_CATEGORIES,
  GARMENT_COLORS,
  type GarmentCategory,
  type GarmentColor,
  type GarmentWarmth,
} from '../../domain';

export const CATEGORY_LABEL: Record<GarmentCategory, string> = {
  t_shirt: 'T-shirt',
  shirt: 'Shirt',
  sweater: 'Sweater',
  pants: 'Pants',
  shorts: 'Shorts',
  skirt: 'Skirt',
  dress: 'Dress',
  coat: 'Coat',
  jacket: 'Jacket',
  sweatshirt: 'Sweatshirt',
  shoes: 'Shoes',
  sneakers: 'Sneakers',
  boots: 'Boots',
  accessory: 'Accessory',
};

export const CATEGORY_OPTIONS = GARMENT_CATEGORIES.map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c],
}));

export const COLOR_LABEL: Record<GarmentColor, string> = {
  black: 'Black',
  white: 'White',
  gray: 'Gray',
  blue: 'Blue',
  navy: 'Navy blue',
  red: 'Red',
  green: 'Green',
  yellow: 'Yellow',
  orange: 'Orange',
  pink: 'Pink',
  purple: 'Purple',
  brown: 'Brown',
  beige: 'Beige',
};

export const COLOR_OPTIONS = GARMENT_COLORS.map((c) => ({
  value: c,
  label: COLOR_LABEL[c],
}));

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

export const WARMTH_LABEL: Record<GarmentWarmth, string> = {
  0: 'Summer',
  1: 'Mild',
  2: 'Warm',
  3: 'Winter',
};

export const WARMTH_OPTIONS = [0, 1, 2, 3].map((w) => ({
  value: w as GarmentWarmth,
  label: WARMTH_LABEL[w as GarmentWarmth],
}));

export function colorsLabel(colors: readonly GarmentColor[]): string {
  return colors.map((c) => COLOR_LABEL[c]).join(' · ');
}
