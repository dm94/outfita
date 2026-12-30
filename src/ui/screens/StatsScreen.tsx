import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import {
  computeWardrobeStats,
  DEFAULT_APP_SETTINGS,
  GARMENT_CATEGORIES,
  type Garment,
  type Outfit,
  type WardrobeStats,
} from '../../domain';
import { categoryLabel } from './labels';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, Header, EmptyState } from '../components';
import { HangerIcon } from '../components/icons';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { t as translateMessage } from '../../i18n';
import { useI18n } from '../i18n/useI18n';

const DAY_MS = 24 * 60 * 60 * 1000;

export function lastWornLabel(lastWornAt: number | null, nowMs: number): string {
  if (lastWornAt === null) return translateMessage('stats.neverWorn');
  const days = Math.floor((nowMs - lastWornAt) / DAY_MS);
  if (days <= 0) return translateMessage('stats.today');
  if (days === 1) return translateMessage('stats.yesterday');
  return translateMessage('stats.daysAgo', { days });
}

export function garmentStatLine(g: Omit<Garment, 'imageUri'>, nowMs: number): string {
  return `${g.name} · ${translateMessage('common.wears', {
    count: g.wearCount,
  })} · ${lastWornLabel(g.lastWornAt, nowMs)}`;
}

export function outfitStatLine(o: Outfit, nowMs: number): string {
  const wears = translateMessage('common.wears', { count: o.wearCount });
  const favorite = o.favorite ? ` · ${translateMessage('stats.favorite')}` : '';
  return `${o.name} · ${wears}${favorite} · ${lastWornLabel(o.lastWornAt, nowMs)}`;
}

export function StatsScreen({ navigation }: RootStackScreenProps<'Stats'>): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);
  const [stats, setStats] = useState<WardrobeStats | null>(null);

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      const nowMs = Date.now();
      const [garments, outfits, settings] = await Promise.all([
        repositories.garmentRepository.listMetadata(),
        repositories.outfitRepository.list(),
        repositories.settingsRepository.get(),
      ]);
      const computed = computeWardrobeStats({
        garments,
        outfits,
        nowMs,
        unusedDays: settings.unusedDaysThreshold ?? DEFAULT_APP_SETTINGS.unusedDaysThreshold,
      });
      if (!cancelled) setStats(computed);
    };
    load().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.root}>
      <Header
        title={t('stats.title')}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} accessible={true}>
        {stats === null ? (
          <Text style={styles.sectionHint} testID="stats-loading">
            {failed ? t('stats.error') : t('stats.loading')}
          </Text>
        ) : (
          <View testID="stats-content">
            <Text style={styles.groupTitle}>{t('stats.overview')}</Text>
            <Card
              style={styles.card}
              accessibilityLabel={t('stats.totalsA11y', {
                items: stats.totalGarments,
                outfits: stats.totalOutfits,
              })}>
              <Text style={styles.itemStrong} testID="stats-totals">
                {t('common.items', { count: stats.totalGarments })} ·{' '}
                {t('common.outfits', { count: stats.totalOutfits })} ·{' '}
                {t('common.favorites', { count: stats.favoriteOutfits })}
              </Text>
            </Card>

            <Text style={styles.groupTitle}>{t('stats.byCategory')}</Text>
            <Card style={styles.card}>
              {GARMENT_CATEGORIES.filter((c) => stats.byCategory[c] > 0).map((c) => (
                <Text key={c} style={styles.item} testID={`stats-cat-${c}`}>
                  {categoryLabel(t, c)}: {stats.byCategory[c]}
                </Text>
              ))}
              {stats.totalGarments === 0 && <Text style={styles.item}>{t('stats.noItems')}</Text>}
            </Card>

            <Text style={styles.groupTitle}>{t('stats.mostWorn')}</Text>
            {stats.mostWornGarments.length === 0 ? (
              <Text style={styles.sectionHint}>{t('stats.noWears')}</Text>
            ) : (
              <Card style={styles.card}>
                {stats.mostWornGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>{t('stats.leastWorn')}</Text>
            {stats.leastWornGarments.length === 0 ? (
              <Text style={styles.sectionHint}>{t('stats.addItems')}</Text>
            ) : (
              <Card style={styles.card}>
                {stats.leastWornGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>{t('stats.recentlyWorn')}</Text>
            {stats.mostRecentlyWorn.length === 0 ? (
              <Text style={styles.sectionHint}>{t('stats.recentlyHint')}</Text>
            ) : (
              <Card style={styles.card}>
                {stats.mostRecentlyWorn.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>{t('stats.unworn')}</Text>
            {stats.unusedGarments.length === 0 ? (
              <Text style={styles.sectionHint}>{t('stats.unwornNone')}</Text>
            ) : (
              <Card style={styles.card}>
                {stats.unusedGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>{t('stats.mostWornOutfits')}</Text>
            {stats.mostWornOutfits.length === 0 ? (
              <EmptyState
                icon={<HangerIcon size={40} color={theme.colors.onBgFaint} />}
                title={t('stats.noOutfitsTitle')}
                message={t('stats.noOutfitsMessage')}
                testID="stats-empty-outfits"
              />
            ) : (
              <Card style={styles.card}>
                {stats.mostWornOutfits.map((o) => (
                  <Text key={o.id} style={styles.item}>
                    {outfitStatLine(o, Date.now())}
                  </Text>
                ))}
              </Card>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    body: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
      marginTop: theme.spacing[3],
    },
    groupTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginTop: theme.spacing[2],
    },
    sectionHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
    card: {
      gap: theme.spacing[2],
    },
    item: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    itemStrong: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
  });
