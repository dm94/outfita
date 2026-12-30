import React from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import policyEn from '../../domain/privacy.json';
import policyEs from '../../domain/privacy.es.json';
import { useTheme } from '../theme/useTheme';
import { Header, Button } from '../components';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

export function PrivacyScreen({ navigation }: RootStackScreenProps<'Privacy'>) {
  const { theme } = useTheme();
  const { t, language } = useI18n();
  const policy = language === 'es' ? policyEs : policyEn;
  const [mailError, setMailError] = React.useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <Header title={policy.title} showBack onBack={() => navigation.goBack()} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: theme.spacing[4] }}
        testID="privacy-content">
        {policy.sections.map(([title, text]) => (
          <React.Fragment key={title}>
            <Text
              accessibilityRole="header"
              style={{
                ...theme.typography.h3,
                color: theme.colors.onBg,
                marginTop: theme.spacing[3],
              }}>
              {title}
            </Text>
            <Text selectable style={{ ...theme.typography.body, color: theme.colors.onBg }}>
              {text}
            </Text>
          </React.Fragment>
        ))}
        <Text selectable style={{ ...theme.typography.body, color: theme.colors.onBg }}>
          {policy.contact}
        </Text>
        <Button
          variant="secondary"
          label={t('privacy.email')}
          onPress={() => {
            setMailError(false);
            void Linking.openURL('mailto:' + policy.contact).catch(() => setMailError(true));
          }}
        />
        {mailError && (
          <Text
            accessibilityLiveRegion="polite"
            style={{ ...theme.typography.body, color: theme.colors.onBg }}>
            {t('privacy.errorEmail')}
          </Text>
        )}
      </ScrollView>
      <Button
        label={t('common.close')}
        onPress={() => navigation.goBack()}
        testID="privacy-close"
      />
    </View>
  );
}
