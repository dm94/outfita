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

const Stack = createStackNavigator<RootStackParamList>();

export function RootNavigator(): React.JSX.Element {
  const { theme } = useTheme();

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
        options={{ title: 'Settings', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.ADD_GARMENT}
        component={AddGarmentScreen}
        options={{ title: 'Add item', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.GARMENT_DETAIL}
        component={GarmentDetailScreen}
        options={{ title: 'Item details', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.OUTFIT_EDITOR}
        component={OutfitEditorScreen}
        options={{ title: 'New outfit', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.STATS}
        component={StatsScreen}
        options={{ title: 'Wear statistics', headerShown: false }}
      />
      <Stack.Screen
        name={ROUTES.PRIVACY}
        component={PrivacyScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
