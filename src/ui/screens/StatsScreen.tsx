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
import { CATEGORY_LABEL } from './labels';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Card, Header, EmptyState } from '../components';
import { HangerIcon } from '../components/icons';
import type { RootStackScreenProps } from '../../app/navigation/types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function lastWornLabel(lastWornAt: number | null, nowMs: number): string {
  if (lastWornAt === null) return 'Never worn';
  const days = Math.floor((nowMs - lastWornAt) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export function garmentStatLine(g: Omit<Garment, 'imageUri'>, nowMs: number): string {
  return `${g.name} · ${g.wearCount} wear${g.wearCount === 1 ? '' : 's'} · ${lastWornLabel(
    g.lastWornAt,
    nowMs,
  )}`;
}

export function outfitStatLine(o: Outfit, nowMs: number): string {
  return `${o.name} · ${o.wearCount} wear${o.wearCount === 1 ? '' : 's'}${
    o.favorite ? ' · favorite' : ''
  } · ${lastWornLabel(o.lastWornAt, nowMs)}`;
}

export function StatsScreen({ navigation }: RootStackScreenProps<'Stats'>): React.JSX.Element {
  const { theme } = useTheme();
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
        title="Wear statistics"
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} accessible={true}>
        {stats === null ? (
          <Text style={styles.sectionHint} testID="stats-loading">
            {failed ? 'Could not load wardrobe data.' : 'Calculating statistics…'}
          </Text>
        ) : (
          <View testID="stats-content">
            <Text style={styles.groupTitle}>Overview</Text>
            <Card
              style={styles.card}
              accessibilityLabel={`Total items: ${stats.totalGarments}. Total outfits: ${stats.totalOutfits}.`}>
              <Text style={styles.itemStrong} testID="stats-totals">
                {stats.totalGarments} item{stats.totalGarments === 1 ? '' : 's'} ·{' '}
                {stats.totalOutfits} outfit{stats.totalOutfits === 1 ? '' : 's'} ·{' '}
                {stats.favoriteOutfits} favorite{stats.favoriteOutfits === 1 ? '' : 's'}
              </Text>
            </Card>

            <Text style={styles.groupTitle}>Items by category</Text>
            <Card style={styles.card}>
              {GARMENT_CATEGORIES.filter((c) => stats.byCategory[c] > 0).map((c) => (
                <Text key={c} style={styles.item} testID={`stats-cat-${c}`}>
                  {CATEGORY_LABEL[c]}: {stats.byCategory[c]}
                </Text>
              ))}
              {stats.totalGarments === 0 && <Text style={styles.item}>No items yet.</Text>}
            </Card>

            <Text style={styles.groupTitle}>Most worn</Text>
            {stats.mostWornGarments.length === 0 ? (
              <Text style={styles.sectionHint}>No wears logged yet.</Text>
            ) : (
              <Card style={styles.card}>
                {stats.mostWornGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>Least worn</Text>
            {stats.leastWornGarments.length === 0 ? (
              <Text style={styles.sectionHint}>Add items to see statistics.</Text>
            ) : (
              <Card style={styles.card}>
                {stats.leastWornGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>Recently worn</Text>
            {stats.mostRecentlyWorn.length === 0 ? (
              <Text style={styles.sectionHint}>Mark an outfit or item as worn to see it here.</Text>
            ) : (
              <Card style={styles.card}>
                {stats.mostRecentlyWorn.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>Unworn past your threshold</Text>
            {stats.unusedGarments.length === 0 ? (
              <Text style={styles.sectionHint}>All items are within your threshold.</Text>
            ) : (
              <Card style={styles.card}>
                {stats.unusedGarments.map((g) => (
                  <Text key={g.id} style={styles.item}>
                    {garmentStatLine(g, Date.now())}
                  </Text>
                ))}
              </Card>
            )}

            <Text style={styles.groupTitle}>Most worn outfits</Text>
            {stats.mostWornOutfits.length === 0 ? (
              <EmptyState
                icon={<HangerIcon size={40} color={theme.colors.onBgFaint} />}
                title="No outfits"
                message="Create your first outfit in Wardrobe."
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
