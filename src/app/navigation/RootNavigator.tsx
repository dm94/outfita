import { createStackNavigator } from '@react-navigation/stack';
import { useTheme } from '../../ui/theme/useTheme';
import { HomeScreen } from '../../ui/screens/HomeScreen';
import { SettingsScreen } from '../../ui/screens/SettingsScreen';
import { AddGarmentScreen } from '../../ui/screens/AddGarmentScreen';
import { GarmentDetailScreen } from '../../ui/screens/GarmentDetailScreen';
import { OutfitEditorScreen } from '../../ui/screens/OutfitEditorScreen';
import { PrivacyScreen } from '../../ui/screens/PrivacyScreen';
import { StatsScreen } from '../../ui/screens/StatsScreen';
import { ROUTES, type RootStackParamList } from './types';
import { useI18n } from '../../ui/i18n/useI18n';

const Stack = createStackNavigator<RootStackParamList>();

export function RootNavigator(): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();

  return (
    <Stack.Navigator
      initialRouteName={ROUTES.HOME}
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.bg },
      }}>
      <Stack.Screen
        name={ROUTES.HOME}
        component={HomeScreen}
        options={{ title: 'Outfita', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.SETTINGS}
        component={SettingsScreen}
        options={{ title: t('common.settings'), headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.ADD_GARMENT}
        component={AddGarmentScreen}
        options={{ title: t('add.title'), headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.GARMENT_DETAIL}
        component={GarmentDetailScreen}
        options={{ title: t('detail.title'), headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.OUTFIT_EDITOR}
        component={OutfitEditorScreen}
        options={{ title: t('outfit.newTitle'), headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.STATS}
        component={StatsScreen}
        options={{ title: t('stats.title'), headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.PRIVACY}
        component={PrivacyScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
