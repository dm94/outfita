import React from 'react';
import { ScrollView, Text } from 'react-native';
import { visionEndpoint } from '../../domain/settingsForm';
import { BottomSheet, Button } from './index';
import { useTheme } from '../theme/useTheme';
import { useI18n } from '../i18n/useI18n';

export function AiConsent({
  photo,
  endpoint,
  visible,
  onCancel,
  onSend,
}: {
  photo: boolean;
  endpoint: string;
  visible: boolean;
  onCancel: () => void;
  onSend: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <BottomSheet
      title={photo ? t('aiConsent.photoTitle') : t('aiConsent.outfitTitle')}
      visible={visible}
      onClose={onCancel}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[4],
          paddingBottom: theme.spacing[3],
        }}>
        <Text style={{ ...theme.typography.body, color: theme.colors.onBg }}>
          {photo ? t('aiConsent.photoBody') : t('aiConsent.outfitBody')}
          {'\n\n'}
          {visionEndpoint(endpoint)}
          {'\n\n'}
          {t('aiConsent.footer')}
        </Text>
      </ScrollView>
      <Button
        label={photo ? t('aiConsent.sendPhoto') : t('aiConsent.sendItems')}
        onPress={onSend}
        testID="ai-confirm"
      />
      <Button label={t('common.cancel')} variant="ghost" onPress={onCancel} testID="ai-cancel" />
    </BottomSheet>
  );
}
