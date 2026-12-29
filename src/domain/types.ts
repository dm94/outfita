export const GARMENT_CATEGORIES = [
  't_shirt',
  'shirt',
  'sweater',
  'pants',
  'shorts',
  'skirt',
  'dress',
  'coat',
  'jacket',
  'sweatshirt',
  'shoes',
  'sneakers',
  'boots',
  'accessory',
] as const;

export type GarmentCategory = (typeof GARMENT_CATEGORIES)[number];

export const GARMENT_COLORS = [
  'black',
  'white',
  'gray',
  'blue',
  'navy',
  'red',
  'green',
  'yellow',
  'orange',
  'pink',
  'purple',
  'brown',
  'beige',
] as const;

export type GarmentColor = (typeof GARMENT_COLORS)[number];

export const GARMENT_WARMTH = [0, 1, 2, 3] as const;

export type GarmentWarmth = (typeof GARMENT_WARMTH)[number];

export interface Garment {
  /** UUID v4 (ids.ts). */
  readonly id: string;

  readonly name: string;

  readonly imageUri: string;

  readonly category: GarmentCategory;

  readonly tags: readonly string[];

  readonly colors: readonly GarmentColor[];

  readonly warmth: GarmentWarmth;

  readonly priceCents?: number | null;
  readonly inLaundry?: boolean;
  readonly wornAt?: readonly number[];
  readonly wearCount: number;

  readonly lastWornAt: number | null;

  readonly createdAt: number;

  readonly updatedAt: number;
}

export interface GarmentDraft {
  name: string;
  imageUri: string;
  category: GarmentCategory;
  tags?: readonly string[];
  colors?: readonly GarmentColor[];
  warmth?: GarmentWarmth;
}

export interface Outfit {
  /** UUID v4. */
  readonly id: string;

  readonly name: string;

  readonly plannedDates?: readonly string[];
  readonly garmentIds: readonly string[];

  readonly favorite: boolean;
  /** Wear count. */
  readonly wornAt?: readonly number[];
  readonly wearCount: number;

  readonly lastWornAt: number | null;
  readonly createdAt: number;
}

export interface WeatherCondition {
  readonly temperatureC: number;

  readonly rainy?: boolean;
}

export interface AppSettings {
  readonly coldMaxC: number;

  readonly hotMinC: number;

  readonly visionBaseUrl: string;

  readonly visionModel: string;

  readonly visionApiKey: string;

  readonly unusedDaysThreshold: number;

  readonly latitude: number | null;

  readonly longitude: number | null;
}

export const DEFAULT_VISION_BASE_URL = 'https://api.openai.com/v1';

export const DEFAULT_VISION_MODEL = 'gpt-4o-mini';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  coldMaxC: 10,
  hotMinC: 25,
  unusedDaysThreshold: 60,
  visionBaseUrl: '',
  visionModel: '',
  visionApiKey: '',
  latitude: null,
  longitude: null,
};

export interface ValidationIssue {
  readonly field: string;
  readonly message: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}
