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
import { HangerIcon, HeartIcon } from '../components/icons';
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

function lastWornInline(lastWornAt: number | null, nowMs: number): string {
  if (lastWornAt === null) return translateMessage('stats.neverWornInline');
  return lastWornLabel(lastWornAt, nowMs);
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

function StatRow({
  name,
  meta,
  value,
  theme,
}: {
  readonly name: string;
  readonly meta: string;
  readonly value?: string;
  readonly theme: Theme;
}): React.JSX.Element {
  const styles = makeStyles(theme);
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.rowMeta}>{meta}</Text>
      </View>
      {value !== undefined && <Text style={styles.rowValue}>{value}</Text>}
    </View>
  );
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

  const now = Date.now();
  const categories = stats ? GARMENT_CATEGORIES.filter((c) => stats.byCategory[c] > 0) : [];
  const maxCategory = stats ? Math.max(1, ...categories.map((c) => stats.byCategory[c])) : 1;

  return (
    <View style={styles.root}>
      <Header
        title={t('stats.title')}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body}>
        {stats === null ? (
          <Text style={styles.hint} testID="stats-loading">
            {failed ? t('stats.error') : t('stats.loading')}
          </Text>
        ) : (
          <View testID="stats-content" style={styles.sections}>
            <Card
              style={styles.overviewCard}
              accessibilityLabel={t('stats.totalsA11y', {
                items: stats.totalGarments,
                outfits: stats.totalOutfits,
              })}>
              <View style={styles.overviewItem} testID="stats-totals">
                <Text style={styles.overviewValue}>{stats.totalGarments}</Text>
                <Text style={styles.overviewLabel}>{t('stats.itemsLabel')}</Text>
              </View>
              <View style={styles.overviewDivider} />
              <View style={styles.overviewItem}>
                <Text style={styles.overviewValue}>{stats.totalOutfits}</Text>
                <Text style={styles.overviewLabel}>{t('stats.outfitsLabel')}</Text>
              </View>
              <View style={styles.overviewDivider} />
              <View style={styles.overviewItem}>
                <Text style={styles.overviewValue}>{stats.favoriteOutfits}</Text>
                <Text style={styles.overviewLabel}>{t('stats.favoritesLabel')}</Text>
              </View>
            </Card>

            <View style={styles.group}>
              <Text style={styles.groupTitle}>{t('stats.byCategory')}</Text>
              <Card style={styles.card}>
                {categories.map((c) => (
                  <View key={c} style={styles.categoryRow} testID={`stats-cat-${c}`}>
                    <View style={styles.categoryHead}>
                      <Text style={styles.rowName}>{categoryLabel(t, c)}</Text>
                      <Text style={styles.rowValue}>{stats.byCategory[c]}</Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${(stats.byCategory[c] / maxCategory) * 100}%` },
                        ]}
                      />
                    </View>
                  </View>
                ))}
                {stats.totalGarments === 0 && <Text style={styles.hint}>{t('stats.noItems')}</Text>}
              </Card>
            </View>

            <View style={styles.group}>
              <Text style={styles.groupTitle}>{t('stats.mostWorn')}</Text>
              {stats.mostWornGarments.length === 0 ? (
                <Text style={styles.hint}>{t('stats.noWears')}</Text>
              ) : (
                <Card style={styles.card}>
                  {stats.mostWornGarments.map((g) => (
                    <StatRow
                      key={g.id}
                      theme={theme}
                      name={g.name}
                      meta={lastWornLabel(g.lastWornAt, now)}
                      value={t('common.wears', { count: g.wearCount })}
                    />
                  ))}
                </Card>
              )}
            </View>

            <View style={styles.group}>
              <Text style={styles.groupTitle}>{t('stats.leastWorn')}</Text>
              {stats.leastWornGarments.length === 0 ? (
                <Text style={styles.hint}>{t('stats.addItems')}</Text>
              ) : (
                <Card style={styles.card}>
                  {stats.leastWornGarments.map((g) => (
                    <StatRow
                      key={g.id}
                      theme={theme}
                      name={g.name}
                      meta={lastWornLabel(g.lastWornAt, now)}
                      value={t('common.wears', { count: g.wearCount })}
                    />
                  ))}
                </Card>
              )}
            </View>

            <View style={styles.group}>
              <Text style={styles.groupTitle}>{t('stats.recentlyWorn')}</Text>
              {stats.mostRecentlyWorn.length === 0 ? (
                <Text style={styles.hint}>{t('stats.recentlyHint')}</Text>
              ) : (
                <Card style={styles.card}>
                  {stats.mostRecentlyWorn.map((g) => (
                    <StatRow
                      key={g.id}
                      theme={theme}
                      name={g.name}
                      meta={lastWornLabel(g.lastWornAt, now)}
                      value={t('common.wears', { count: g.wearCount })}
                    />
                  ))}
                </Card>
              )}
            </View>

            <View style={styles.group}>
              <Text style={styles.groupTitle}>{t('stats.unworn')}</Text>
              {stats.unusedGarments.length === 0 ? (
                <Text style={styles.hint}>{t('stats.unwornNone')}</Text>
              ) : (
                <Card style={styles.card}>
                  {stats.unusedGarments.map((g) => (
                    <StatRow
                      key={g.id}
                      theme={theme}
                      name={g.name}
                      meta={lastWornLabel(g.lastWornAt, now)}
                      value={t('common.wears', { count: g.wearCount })}
                    />
                  ))}
                </Card>
              )}
            </View>

            <View style={styles.group}>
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
                    <View key={o.id} style={styles.outfitRow}>
                      {o.favorite && <HeartIcon size={16} color={theme.colors.accent} />}
                      <View style={styles.outfitRowText}>
                        <StatRow
                          theme={theme}
                          name={o.name}
                          meta={[
                            o.favorite ? t('stats.favorite') : null,
                            lastWornInline(o.lastWornAt, now),
                          ]
                            .filter((part): part is string => part !== null)
                            .join(' · ')}
                          value={t('common.wears', { count: o.wearCount })}
                        />
                      </View>
                    </View>
                  ))}
                </Card>
              )}
            </View>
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
      paddingBottom: theme.spacing[6],
    },
    sections: {
      gap: theme.spacing[5],
    },
    group: {
      gap: theme.spacing[2],
    },
    groupTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    hint: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    overviewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: theme.spacing[4],
      paddingHorizontal: theme.spacing[2],
    },
    overviewItem: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
    },
    overviewValue: {
      ...theme.typography.h1,
      color: theme.colors.primary,
      fontVariant: ['tabular-nums'],
    },
    overviewLabel: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    overviewDivider: {
      width: StyleSheet.hairlineWidth,
      alignSelf: 'stretch',
      backgroundColor: theme.colors.outline,
    },
    card: {
      paddingVertical: theme.spacing[2],
      paddingHorizontal: theme.spacing[4],
      gap: theme.spacing[3],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    rowText: {
      flex: 1,
      gap: 2,
    },
    rowName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
      flexShrink: 1,
    },
    rowMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    rowValue: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
      fontVariant: ['tabular-nums'],
    },
    categoryRow: {
      gap: theme.spacing[2],
    },
    categoryHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[2],
    },
    barTrack: {
      height: 6,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.skeleton,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.primary,
    },
    outfitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    outfitRowText: {
      flex: 1,
    },
  });
