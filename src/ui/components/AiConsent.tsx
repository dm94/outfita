import React from 'react';
import { ScrollView, Text } from 'react-native';
import { visionEndpoint } from '../../domain/settingsForm';
import { BottomSheet, Button } from './index';
import { useTheme } from '../theme/useTheme';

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
  return (
    <BottomSheet
      title={photo ? 'Analyze this photo?' : 'Request outfit ideas?'}
      visible={visible}
      onClose={onCancel}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: theme.spacing[4],
          paddingBottom: theme.spacing[3],
        }}>
        <Text style={{ ...theme.typography.body, color: theme.colors.onBg }}>
          {photo
            ? 'Outfita will send this photo to your AI provider to suggest item details. Check the image for personal information first.'
            : 'Outfita will send eligible item names, categories, warmth levels and the current temperature to your AI provider. Photos stay on your device.'}
          {'\n\n'}
          {visionEndpoint(endpoint)}
          {'\n\n'}The provider receives your API key and may retain requests under its own policy.
          You can cancel and continue manually.
        </Text>
      </ScrollView>
      <Button
        label={photo ? 'Send photo' : 'Send item details'}
        onPress={onSend}
        testID="ai-confirm"
      />
      <Button label="Cancel" variant="ghost" onPress={onCancel} testID="ai-cancel" />
    </BottomSheet>
  );
}
