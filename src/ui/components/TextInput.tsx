// Design system §5.3: surface + borde outline; foco: borde primary 2 px.

import React, { useState } from 'react';
import {
  KeyboardTypeOptions,
  Pressable,
  StyleSheet,
  Text,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { CloseIcon } from './icons';
import { useI18n } from '../i18n/useI18n';

export type TextInputType = 'text' | 'numeric' | 'search';

export interface TextInputProps {
  /** Label shown above the input (always visible, never placeholder). */
  readonly label: string;
  /** Current value. */
  readonly value: string;
  /** Called when the user changes the text. */
  readonly onChangeText: (text: string) => void;
  /** Input type for keyboardType and formatting. */
  readonly type?: TextInputType;
  /** Placeholder text shown when empty (secondary hint). */
  readonly placeholder?: string;
  /** Error message shown below the input. */
  readonly error?: string | undefined;
  /** Set to true to make the input non-editable. */
  readonly disabled?: boolean;
  /** Called on submit (returnKeyLabel). */
  readonly onSubmitEditing?: () => void;
  /** Return key label. */
  readonly returnKeyLabel?: string;
  /** accessibilityLabel override. */
  readonly accessibilityLabel?: string;

  readonly secure?: boolean;
  readonly testID?: string;
}

export function TextInput({
  label,
  value,
  onChangeText,
  type = 'text',
  placeholder,
  error,
  disabled = false,
  onSubmitEditing,
  returnKeyLabel,
  accessibilityLabel,
  secure = false,
  testID,
}: TextInputProps): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const styles = makeStyles(theme);

  const keyboardType: KeyboardTypeOptions = type === 'numeric' ? 'numeric' : 'default';

  const hasClearButton = type === 'search' && value.length > 0;

  const borderColor = error
    ? theme.colors.danger
    : focused
    ? theme.colors.primary
    : theme.colors.outline;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: error ? theme.colors.danger : theme.colors.onBgMuted }]}>
        {label}
      </Text>
      <View style={[styles.inputWrapper, { borderColor, borderWidth: focused ? 2 : 1 }]}>
        <RNTextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.onBgFaint}
          editable={!disabled}
          returnKeyLabel={returnKeyLabel}
          secureTextEntry={secure}
          style={[styles.input, { color: disabled ? theme.colors.onBgFaint : theme.colors.onBg }]}
          accessibilityLabel={accessibilityLabel ?? label}
          testID={testID}
        />
        {hasClearButton && (
          <Pressable
            onPress={() => onChangeText('')}
            accessibilityLabel={t('common.clearSearch')}
            style={styles.clearButton}
            hitSlop={8}>
            <CloseIcon size={14} color={theme.colors.onBgMuted} />
          </Pressable>
        )}
      </View>
      {error && <Text style={[styles.errorText, { color: theme.colors.danger }]}>{error}</Text>}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      gap: theme.spacing[1],
    },
    label: {
      ...theme.typography.label,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.sm,
      minHeight: 48,
      paddingHorizontal: theme.spacing[3],
    },
    input: {
      flex: 1,
      ...theme.typography.body,
      paddingVertical: 0,
    },
    clearButton: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -theme.spacing[2],
    },
    errorText: {
      ...theme.typography.caption,
    },
  });
