import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import policyEn from '../../domain/privacy.json';
import policyEs from '../../domain/privacy.es.json';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Header, Button } from '../components';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

export function PrivacyScreen({ navigation }: RootStackScreenProps<'Privacy'>) {
  const { theme } = useTheme();
  const { t, language } = useI18n();
  const styles = makeStyles(theme);
  const policy = language === 'es' ? policyEs : policyEn;
  const [mailError, setMailError] = React.useState(false);
  return (
    <View style={styles.root}>
      <Header title={policy.title} showBack onBack={() => navigation.goBack()} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        testID="privacy-content">
        {policy.sections.map(([title, text]) => (
          <View key={title} style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {title}
            </Text>
            <Text selectable style={styles.paragraph}>
              {text}
            </Text>
          </View>
        ))}
        <View style={styles.section}>
          <Text selectable style={styles.paragraph}>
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
        </View>
        {mailError && (
          <Text accessibilityLiveRegion="polite" style={styles.paragraph}>
            {t('privacy.errorEmail')}
          </Text>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('common.close')}
          onPress={() => navigation.goBack()}
          testID="privacy-close"
        />
      </View>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    scroll: {
      flex: 1,
    },
    body: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[5],
      gap: theme.spacing[4],
    },
    section: {
      gap: theme.spacing[2],
    },
    sectionTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    paragraph: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    footer: {
      paddingHorizontal: theme.spacing[4],
      paddingTop: theme.spacing[3],
      paddingBottom: theme.spacing[4],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outline,
    },
  });
