import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  PlusIcon,
  MinusIcon,
  CloseIcon,
  ChevronLeftIcon,
  SlidersIcon,
} from '../src/ui/components/icons';
import { ThemeProvider } from '../src/ui/theme/ThemeContext';
import { useTheme } from '../src/ui/theme/useTheme';
import { Header } from '../src/ui/components/Header';

function Row({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 12 }}>
      {children}
      <Text style={{ color: theme.colors.onBg, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

function Gallery(): React.JSX.Element {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg, padding: 16 }}>
      <Text style={{ color: theme.colors.onBg, fontSize: 18, fontWeight: '700' }}>
        Vector icons — light theme
      </Text>
      <Row label="Plus 22 (header)">
        <View style={styles.tileLight}>
          <PlusIcon size={22} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Sliders 22 (settings)">
        <View style={styles.tileLight}>
          <SlidersIcon size={22} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Chevron 26 (back)">
        <View style={styles.tileLight}>
          <ChevronLeftIcon size={26} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Plus/Minus 20 (stepper)">
        <View style={styles.tileLight}>
          <MinusIcon size={20} color={theme.colors.primary} />
        </View>
        <View style={styles.tileLight}>
          <PlusIcon size={20} color={theme.colors.primary} />
        </View>
      </Row>
      <Row label="Close 14 (input) and 12 (chip)">
        <View style={styles.tileLight}>
          <CloseIcon size={14} color={theme.colors.onBgMuted} />
        </View>
        <View style={styles.tileLight}>
          <CloseIcon size={12} color={theme.colors.onBg} />
        </View>
      </Row>
      <Text style={{ color: theme.colors.onBg, fontSize: 18, fontWeight: '700', marginTop: 12 }}>
        Header component
      </Text>
      <Header
        title="Wardrobe"
        actionIcon="plus"
        onActionPress={() => undefined}
        actionAccessibilityLabel="Add item"
        secondaryActionIcon="sliders"
        onSecondaryActionPress={() => undefined}
        secondaryActionAccessibilityLabel="Open settings"
      />
      <Text style={{ color: theme.colors.onBgMuted, fontSize: 12, marginTop: 8 }}>
        Icons should have consistent stroke widths and visual weight, centered in 40 px boxes.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tileLight: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D5D9D5',
  },
});

export default function IconsDemo(): React.JSX.Element {
  return (
    <ThemeProvider>
      <Gallery />
    </ThemeProvider>
  );
}
