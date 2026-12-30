import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useEffect } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { useI18n } from '../i18n/useI18n';

export interface BottomSheetProps {
  /** Visible state (controlled). */
  readonly visible: boolean;
  /** Called when the user taps the backdrop or the close button. */
  readonly onClose: () => void;
  /** Sheet title. */
  readonly title?: string;
  /** Sheet content. */
  readonly children: React.ReactNode;
  readonly testID?: string;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
  testID,
}: BottomSheetProps): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);
  const insets = useSafeAreaInsets();
  const translateY = React.useRef(new Animated.Value(400)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: visible ? 0 : 400,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [visible, translateY]);

  return (
    <Modal visible={visible} transparent={true} animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t('common.close')}
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(theme.spacing[5], insets.bottom + theme.spacing[2]),
              transform: [{ translateY }],
            },
          ]}
          testID={testID}>
          <View style={styles.handle} aria-hidden={true} />
          <View style={styles.content}>
            {title !== undefined && <Text style={styles.title}>{title}</Text>}
            {children}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: theme.colors.scrim,
    },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      paddingBottom: theme.spacing[5],
      maxHeight: '85%',
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.outline,
      marginTop: theme.spacing[2],
      marginBottom: theme.spacing[2],
    },
    content: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[1],
      gap: theme.spacing[3],
    },
    title: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
  });
