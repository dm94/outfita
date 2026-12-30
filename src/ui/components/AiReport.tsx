import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { REPORT_URL, reportAi, type AiFeature, type AiReason } from '../../services/reportAi';
import { useTheme } from '../theme/useTheme';
import { Button } from './Button';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../../i18n';

const REASON_KEY: Record<AiReason, MessageKey> = {
  unsafe: 'reason.unsafe',
  misleading: 'reason.misleading',
  other: 'reason.other',
};

export function AiReport({ feature }: { feature: AiFeature }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async (reason: AiReason) => {
    setSending(true);
    try {
      await reportAi(feature, reason);
      setMessage(t('aiReport.sent'));
      setOpen(false);
    } catch {
      setMessage(t('aiReport.failed'));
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
          label={t('aiReport.button')}
          onPress={() => {
            setOpen(true);
            setMessage('');
          }}
        />
      ) : (
        <>
          {REPORT_URL ? (
            <>
              <Text style={style}>{t('aiReport.directHint')}</Text>
              {(['unsafe', 'misleading', 'other'] as const).map((reason) => (
                <Button
                  variant="secondary"
                  key={reason}
                  label={t('aiReport.reportAs', { reason: t(REASON_KEY[reason]) })}
                  disabled={sending}
                  onPress={() => {
                    void submit(reason);
                  }}
                />
              ))}
            </>
          ) : (
            <>
              <Text style={style}>{t('aiReport.githubHint')}</Text>
              <Button
                variant="secondary"
                label={t('aiReport.openGithub')}
                onPress={() => {
                  void Linking.openURL(
                    'https://github.com/dm94/outfita/issues/new?title=AI%20' +
                      feature +
                      '%20feedback',
                  ).catch(() => setMessage(t('aiReport.errorGithub')));
                }}
              />
            </>
          )}
          <Button
            variant="ghost"
            label={t('common.cancel')}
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
