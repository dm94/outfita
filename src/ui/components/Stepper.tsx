import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { MinusIcon, PlusIcon } from './icons';
import { useI18n } from '../i18n/useI18n';

export interface StepperProps {
  /** Current numeric value. */
  readonly value: number;
  /** Called when the value changes. */
  readonly onChange: (value: number) => void;
  /** Minimum allowed value. */
  readonly min?: number;
  /** Maximum allowed value. */
  readonly max?: number;
  /** Step size when incrementing/decrementing. */
  readonly step?: number;
  /** Unit label shown next to the value, e.g. "kg" or "s". */
  readonly unit?: string;
  /** Label for accessibility (e.g. "Peso actual"). */
  readonly label?: string;
  /** Called with the step size for hold-to-repeat acceleration (ms). */
  readonly onHoldStep?: (step: number) => void;
  readonly testID?: string;
}

const HOLD_INITIAL_DELAY_MS = 500;
const HOLD_REPEAT_INTERVAL_MS = 80;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  unit,
  label,
  testID,
}: StepperProps): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const change = useCallback(
    (delta: number) => {
      const next = clamp(Math.round((value + delta) / step) * step, min, max);
      if (next !== value) onChange(next);
    },
    [value, step, min, max, onChange],
  );

  const startHold = useCallback(
    (delta: number) => {
      holdTimeoutRef.current = setTimeout(() => {
        holdTimerRef.current = setInterval(() => change(delta), HOLD_REPEAT_INTERVAL_MS);
      }, HOLD_INITIAL_DELAY_MS);
    },
    [change],
  );

  const stopHold = useCallback(() => {
    if (holdTimeoutRef.current) clearTimeout(holdTimeoutRef.current);
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimeoutRef.current = null;
    holdTimerRef.current = null;
  }, []);

  // Cleanup on unmount
  useEffect(() => () => stopHold(), [stopHold]);

  const canDecrement = value > min;
  const canIncrement = value < max;

  const valueText = unit ? `${value} ${unit}` : `${value}`;

  return (
    <View style={styles.wrapper} testID={testID}>
      <Pressable
        onPress={() => change(-step)}
        onPressIn={() => canDecrement && startHold(-step)}
        onPressOut={stopHold}
        disabled={!canDecrement}
        accessibilityRole="button"
        accessibilityLabel={t('common.decrease', {
          label: label ?? t('common.value').toLowerCase(),
        })}
        accessibilityState={{ disabled: !canDecrement }}
        style={[styles.button, !canDecrement && styles.buttonDisabled]}>
        <MinusIcon size={20} color={canDecrement ? theme.colors.primary : theme.colors.onBgFaint} />
      </Pressable>

      <View
        style={styles.valueContainer}
        accessibilityRole="text"
        accessibilityLabel={`${label ?? t('common.value')}: ${valueText}`}>
        <Text style={[styles.value, { color: theme.colors.onBg }]}>{valueText}</Text>
      </View>

      <Pressable
        onPress={() => change(step)}
        onPressIn={() => canIncrement && startHold(step)}
        onPressOut={stopHold}
        disabled={!canIncrement}
        accessibilityRole="button"
        accessibilityLabel={t('common.increase', {
          label: label ?? t('common.value').toLowerCase(),
        })}
        accessibilityState={{ disabled: !canIncrement }}
        style={[styles.button, !canIncrement && styles.buttonDisabled]}>
        <PlusIcon size={20} color={canIncrement ? theme.colors.primary : theme.colors.onBgFaint} />
      </Pressable>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    button: {
      width: 48,
      height: 48,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonDisabled: {
      opacity: 0.45,
    },
    valueContainer: {
      minWidth: 64,
      alignItems: 'center',
      justifyContent: 'center',
    },
    value: {
      ...theme.typography.numeric,
      fontVariant: ['tabular-nums'],
    },
  });
