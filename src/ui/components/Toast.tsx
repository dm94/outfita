import React, { useEffect } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';

export type ToastVariant = 'info' | 'success' | 'error';

export interface ToastProps {
  /** Visible state (controlled). */
  readonly visible: boolean;
  /** Message text. */
  readonly message: string;
  /** Visual variant. */
  readonly variant?: ToastVariant;
  /** Auto-hide delay in ms; 0 = no auto-hide. Default 2500. */
  readonly duration?: number;
  /** Called after auto-hide fires (not on manual hide). */
  readonly onDismiss?: () => void;
  readonly testID?: string;
}

export function Toast({
  visible,
  message,
  variant = 'info',
  duration = 2_500,
  onDismiss,
  testID,
}: ToastProps): React.JSX.Element | null {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const opacity = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
      if (duration > 0 && onDismiss !== undefined) {
        const timer = setTimeout(onDismiss, duration);
        return () => clearTimeout(timer);
      }
    } else {
      opacity.setValue(0);
    }
    return undefined;
  }, [visible, duration, onDismiss, opacity]);

  if (!visible) {
    return null;
  }

  const backgroundColor =
    variant === 'error'
      ? theme.colors.danger
      : variant === 'success'
      ? theme.colors.primary
      : theme.colors.onBg;

  const foreground =
    variant === 'error'
      ? theme.colors.onDanger
      : variant === 'success'
      ? theme.colors.onPrimary
      : theme.colors.bg;

  return (
    <Animated.View
      style={[styles.container, styles[variant], { backgroundColor, opacity }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={testID}>
      <Text style={[styles.message, { color: foreground }]}>{message}</Text>
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      position: 'absolute',
      bottom: theme.spacing[6],
      alignSelf: 'center',
      width: '100%',
      maxWidth: 520,
      marginHorizontal: theme.spacing[4],
      borderRadius: theme.radius.md,
      paddingVertical: theme.spacing[3],
      paddingHorizontal: theme.spacing[4],
      alignItems: 'center',
      shadowColor: theme.shadows[2].shadowColor,
      shadowOffset: theme.shadows[2].shadowOffset,
      shadowOpacity: theme.shadows[2].shadowOpacity,
      shadowRadius: theme.shadows[2].shadowRadius,
      elevation: theme.shadows[2].elevation,
    },
    message: {
      ...theme.typography.body,
      textAlign: 'center',
    },
    info: {},
    success: {},
    error: {},
  });
