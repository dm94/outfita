import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost';

export interface ButtonProps {
  /** Variant of the button. Determines color, height and border treatment. */
  readonly variant?: ButtonVariant;
  /** Button text. */
  readonly label: string;
  /** Optional leading icon rendered before the label. */
  readonly icon?: React.ReactNode;
  /** Called on tap. */
  readonly onPress?: () => void;
  /** Disabled state: opacity 0.45, no press feedback. */
  readonly disabled?: boolean;
  /** Show a spinner instead of the label (async actions). */
  readonly loading?: boolean;
  /** accessibilityLabel override; defaults to `label`. */
  readonly accessibilityLabel?: string;
  /** Optional testID for e2e. */
  readonly testID?: string;
}

const HEIGHT = 48;

export function Button({
  variant = 'primary',
  label,
  icon,
  onPress,
  disabled = false,
  loading = false,
  accessibilityLabel,
  testID,
}: ButtonProps): React.JSX.Element {
  const { theme } = useTheme();
  const [pressed, setPressed] = useState(false);
  const styles = makeStyles(theme);
  const isInactive = disabled || loading;

  const background =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'destructive'
      ? theme.colors.danger
      : variant === 'secondary'
      ? theme.colors.surface
      : 'transparent';

  const foreground =
    variant === 'primary'
      ? theme.colors.onPrimary
      : variant === 'destructive'
      ? theme.colors.onDanger
      : variant === 'secondary'
      ? theme.colors.onBg
      : theme.colors.primary;

  return (
    <View style={variant === 'ghost' ? undefined : styles.fluidWrapper}>
      <Pressable
        onPress={onPress}
        disabled={isInactive}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isInactive, busy: loading }}
        style={() => [
          styles.base,
          styles[variant],
          {
            backgroundColor: background,
            transform: pressed ? [{ scale: 0.98 }] : [{ scale: 1 }],
            opacity: isInactive ? 0.45 : pressed ? 0.8 : 1,
          },
        ]}
        testID={testID}>
        {loading ? (
          <ActivityIndicator color={foreground} />
        ) : (
          <View style={styles.labelRow}>
            {icon}
            <Text style={[styles.label, { color: foreground }]}>{label}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    fluidWrapper: {
      alignSelf: 'stretch',
    },
    base: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[4],
      minHeight: HEIGHT,
    },
    primary: {},
    secondary: {
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    destructive: {},
    ghost: {
      alignSelf: 'flex-start',
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    label: {
      ...theme.typography.bodyStrong,
    },
  });
