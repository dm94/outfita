import React from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar, StyleSheet, Platform } from 'react-native';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { ThemeProvider } from '../ui/theme/ThemeContext';
import { useTheme } from '../ui/theme/useTheme';
import { RootNavigator } from './navigation/RootNavigator';

function ThemedApp(): React.JSX.Element {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme : DefaultTheme).colors,
      background: theme.colors.bg,
      card: theme.colors.bg,
      text: theme.colors.onBg,
      border: theme.colors.outline,
      primary: theme.colors.primary,
      notification: theme.colors.accent,
    },
  };

  return (
    <SafeAreaView
      edges={Platform.OS === 'android' ? ['top', 'left', 'right', 'bottom'] : []}
      style={[styles.safe, { backgroundColor: theme.colors.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <NavigationContainer theme={navTheme}>
        <RootNavigator />
      </NavigationContainer>
    </SafeAreaView>
  );
}

export function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
});
