import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { CloseIcon } from './icons';
import { useI18n } from '../i18n/useI18n';

export type ChipVariant = 'default' | 'selected' | 'filter';

export interface ChipProps {
  /** Chip text. */
  readonly label: string;
  /** Visual state. */
  readonly variant?: ChipVariant;
  /** Called on tap (select / remove for filter). */
  readonly onPress?: () => void;
  /** Disabled state. */
  readonly disabled?: boolean;
  /** accessibilityLabel override. */
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

export function Chip({
  label,
  variant = 'default',
  onPress,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);

  const isSelected = variant === 'selected';
  const isFilter = variant === 'filter';

  const backgroundColor = isSelected ? theme.colors.primarySoft : 'transparent';
  const borderColor = isSelected ? theme.colors.primarySoft : theme.colors.outline;
  const textColor = isSelected ? theme.colors.onPrimarySoft : theme.colors.onBg;

  const a11yLabel = accessibilityLabel ?? (isFilter ? t('common.removeFilter', { label }) : label);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ disabled, selected: isSelected }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor, borderColor, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
      ]}
      hitSlop={6}
      testID={testID}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
        {isFilter && <CloseIcon size={12} color={textColor} />}
      </View>
    </Pressable>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    base: {
      borderRadius: theme.radius.pill,
      borderWidth: 1,
      minHeight: 32,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[1],
      justifyContent: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
    },
    label: {
      ...theme.typography.label,
    },
  });
