import type { RouteProp } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';

export type RootStackParamList = {
  Home: undefined;
  Settings: undefined;

  AddGarment: undefined;

  GarmentDetail: { readonly garmentId: string };

  OutfitEditor: { readonly outfitId: string } | undefined;

  Privacy: undefined;
  Stats: undefined;
};

export type RootStackScreenProps<K extends keyof RootStackParamList> = {
  readonly navigation: StackNavigationProp<RootStackParamList, K>;
  readonly route: RouteProp<RootStackParamList, K>;
};

export const ROUTES = {
  HOME: 'Home',
  SETTINGS: 'Settings',
  ADD_GARMENT: 'AddGarment',
  GARMENT_DETAIL: 'GarmentDetail',
  OUTFIT_EDITOR: 'OutfitEditor',
  PRIVACY: 'Privacy',
  STATS: 'Stats',
} as const;
