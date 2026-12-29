import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';

export type CardVariant = 'default' | 'interactive';
export type CardAccent = 'none' | 'primary' | 'accent' | 'danger';

export interface CardProps {
  readonly variant?: CardVariant;
  /** Left accent bar color. 'none' = no bar. */
  readonly accent?: CardAccent;
  /** When provided the card becomes pressable. */
  readonly onPress?: () => void;
  readonly children: React.ReactNode;
  readonly style?: ViewStyle;
  /** accessibilityLabel for interactive cards. */
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

export function Card({
  variant = 'default',
  accent = 'none',
  onPress,
  children,
  style,
  accessibilityLabel,
  testID,
}: CardProps): React.JSX.Element {
  const { theme } = useTheme();
  const [pressed, setPressed] = useState(false);
  const styles = makeStyles(theme);

  const accentColor =
    accent === 'primary'
      ? theme.colors.primary
      : accent === 'accent'
      ? theme.colors.accent
      : accent === 'danger'
      ? theme.colors.danger
      : undefined;

  const isInteractive = variant === 'interactive' && onPress !== undefined;

  const body = (
    <View
      style={[
        styles.base,
        {
          backgroundColor: theme.colors.surface,
          shadowColor: theme.shadows[1].shadowColor,
          shadowOpacity: pressed ? 0 : theme.shadows[1].shadowOpacity,
          shadowRadius: pressed ? 0 : theme.shadows[1].shadowRadius,
          shadowOffset: theme.shadows[1].shadowOffset,
          elevation: pressed ? 0 : theme.shadows[1].elevation,
          opacity: pressed && isInteractive ? 0.92 : 1,
          borderLeftWidth: accentColor ? 4 : 0,
          borderLeftColor: accentColor,
        },
        style,
      ]}>
      {children}
    </View>
  );

  if (isInteractive) {
    return (
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={styles.stretch}>
        {body}
      </Pressable>
    );
  }

  return body;
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      borderRadius: theme.radius.md,
      padding: theme.spacing[4],
      minHeight: 48,
    },
    stretch: {
      alignSelf: 'stretch',
    },
  });
