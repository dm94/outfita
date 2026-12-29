import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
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
    <View style={styles.safe}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={theme.colors.bg}
      />
      <NavigationContainer theme={navTheme}>
        <RootNavigator />
      </NavigationContainer>
    </View>
  );
}

export function App(): React.JSX.Element {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}

export default App;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
});
