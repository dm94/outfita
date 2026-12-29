import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { REPORT_URL, reportAi, type AiFeature, type AiReason } from '../../services/reportAi';
import { useTheme } from '../theme/useTheme';
import { Button } from './Button';

export function AiReport({ feature }: { feature: AiFeature }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async (reason: AiReason) => {
    setSending(true);
    try {
      await reportAi(feature, reason);
      setMessage('Report sent. Thank you.');
      setOpen(false);
    } catch {
      setMessage('Report not sent. Please try again.');
    } finally {
      setSending(false);
    }
  };
  const style = { ...theme.typography.caption, color: theme.colors.onBg };
  return (
    <View>
      {!open ? (
        <Button
          variant="ghost"
          label="Report AI response"
          onPress={() => {
            setOpen(true);
            setMessage('');
          }}
        />
      ) : (
        <>
          {REPORT_URL ? (
            <>
              <Text style={style}>
                Send only the feature and reason to the maintainer. No photos, item names, responses
                or keys are attached.
              </Text>
              {(['unsafe', 'misleading', 'other'] as const).map((reason) => (
                <Button
                  variant="secondary"
                  key={reason}
                  label={'Report as ' + reason}
                  disabled={sending}
                  onPress={() => {
                    void submit(reason);
                  }}
                />
              ))}
            </>
          ) : (
            <>
              <Text style={style}>
                Reports currently open on GitHub and are public. Describe the issue without
                including personal data, photos or API keys. Nothing from your wardrobe is attached.
              </Text>
              <Button
                variant="secondary"
                label="Open GitHub report"
                onPress={() => {
                  void Linking.openURL(
                    'https://github.com/dm94/outfita/issues/new?title=AI%20' +
                      feature +
                      '%20feedback',
                  ).catch(() => setMessage('Could not open GitHub.'));
                }}
              />
            </>
          )}
          <Button
            variant="ghost"
            label="Cancel"
            disabled={sending}
            onPress={() => setOpen(false)}
          />
        </>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={style}>
          {message}
        </Text>
      )}
    </View>
  );
}
