import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button } from './Button';
import { HangerIcon } from './icons';

export interface EmptyStateProps {
  readonly icon?: React.ReactNode;
  /** Main message (what is empty). */
  readonly title: string;
  /** Actionable hint (what to do). */
  readonly message?: string;
  /** CTA label; omit to render no button. */
  readonly ctaLabel?: string;
  /** CTA handler; required when ctaLabel is set. */
  readonly onCtaPress?: () => void;
  readonly testID?: string;
}

export function EmptyState({
  icon,
  title,
  message,
  ctaLabel,
  onCtaPress,
  testID,
}: EmptyStateProps): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  return (
    <View style={styles.container} testID={testID} accessibilityRole="text">
      <View style={styles.icon} aria-hidden={true}>
        {icon ?? <HangerIcon size={48} color={theme.colors.onBgFaint} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message !== undefined && <Text style={styles.message}>{message}</Text>}
      {ctaLabel !== undefined && onCtaPress !== undefined && (
        <View style={styles.cta}>
          <Button variant="primary" label={ctaLabel} onPress={onCtaPress} />
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing[8],
      paddingHorizontal: theme.spacing[6],
    },
    icon: {
      fontSize: 48,
      marginBottom: theme.spacing[3],
    },
    title: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      textAlign: 'center',
      marginBottom: theme.spacing[2],
    },
    message: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      textAlign: 'center',
      maxWidth: 280,
    },
    cta: {
      marginTop: theme.spacing[5],
      alignSelf: 'stretch',
    },
  });
