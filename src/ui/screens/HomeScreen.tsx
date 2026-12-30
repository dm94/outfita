import { AiReport } from '../components/AiReport';
import { AiConsent } from '../components/AiConsent';
import { WardrobeCalendar } from './WardrobeCalendar';
import { thermalFeel, warmthRangeFor } from '../../domain/recommendation';
import { WearButton } from './WearButton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import {
  recommend,
  eligibleGarments,
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Garment,
  type Outfit,
  type Suggestion,
} from '../../domain';
import { weatherService, type WeatherSnapshot } from '../../services/weatherService';
import {
  fetchAiOutfitSuggestions,
  isAiRecommenderConfigured,
  AI_REC_MAX_SUGGESTIONS,
} from '../../services/aiRecommenderClient';
import type { AiOutfitSuggestion } from '../../services/types';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button, Card, EmptyState, Header } from '../components';
import {
  ChevronRightIcon,
  CloudIcon,
  HangerIcon,
  HeartIcon,
  SparklesIcon,
} from '../components/icons';
import { categoryLabel } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

const FALLBACK_TEMPERATURE_C = 20;

const MAX_SUGGESTIONS = 3;

export function HomeScreen({ navigation }: RootStackScreenProps<'Home'>): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);
  const [failure, setFailure] = useState('');
  const [wearing, setWearing] = useState(false);
  const [garments, setGarments] = useState<readonly Garment[]>([]);
  const [outfits, setOutfits] = useState<readonly Outfit[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);

  const [aiSuggestions, setAiSuggestions] = useState<readonly AiOutfitSuggestion[]>([]);
  const [aiError, setAiError] = useState<string | null>(null);
  const [confirmAi, setConfirmAi] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const [nowMs, setNowMs] = useState(Date.now);
  const refreshId = useRef(0);
  const listRef = useRef<FlatList<Garment | null>>(null);
  const scrollOffset = useRef(0);
  const calendarBlockRef = useRef<View>(null);
  const onCalendarExpanded = useCallback((): void => {
    calendarBlockRef.current?.measureInWindow((_x, y, _width, height) => {
      const visibleBottom = Dimensions.get('window').height - 96;
      const overflow = y + height - visibleBottom;
      if (overflow <= 0) return;
      const offset = scrollOffset.current + Math.min(overflow, Math.max(0, y - 96));
      listRef.current?.scrollToOffset({ offset, animated: true });
    });
  }, []);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const refresh = useCallback(async (): Promise<void> => {
    const current = ++refreshId.current;
    const [g, o, s] = await Promise.all([
      repositories.garmentRepository.list(),
      repositories.outfitRepository.list(),
      repositories.settingsRepository.get(),
    ]);
    if (current !== refreshId.current) return;
    setAiError(null);
    setAiLoading(false);
    setFailure('');
    setAiSuggestions([]);
    setNowMs(Date.now());
    setGarments(g);
    setOutfits(o);
    setSettings(s);

    setWeather(null);
    if (s.latitude === null || s.longitude === null) {
      setWeatherLoading(false);
      return;
    }
    setWeatherLoading(true);
    const snapshot = await weatherService.getCurrentTemperature(s.latitude, s.longitude);
    if (current !== refreshId.current) return;
    setWeather(snapshot);
    setWeatherLoading(false);
  }, []);

  useEffect(() => {
    const focusRefresh = (): void => {
      refresh().catch(() => setFailure(t('home.error.load')));
    };
    const unsub = navigation.addListener('focus', focusRefresh);
    focusRefresh();
    return () => {
      refreshId.current += 1;
      unsub();
    };
  }, [refresh, navigation, t]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const effectiveTemperatureC = weather?.temperatureC ?? FALLBACK_TEMPERATURE_C;
  const weatherLabel = useMemo(() => {
    const temp = `${effectiveTemperatureC.toFixed(1).replace(/\\.0$/, '')} °C`;
    if (weather !== null) return t('home.weather.current', { temp });
    if (weatherLoading) return t('home.weather.checking');
    if (settings.latitude !== null && settings.longitude !== null)
      return t('home.weather.unavailable', { temp });
    return t('home.weather.default', { temp });
  }, [weather, weatherLoading, settings.latitude, settings.longitude, effectiveTemperatureC, t]);
  const [minWarmth, maxWarmth] = warmthRangeFor(
    thermalFeel({ temperatureC: effectiveTemperatureC }, settings),
  );
  const suggestions = useMemo(
    () =>
      recommend({
        nowMs: nowMs,
        weather: { temperatureC: effectiveTemperatureC },
        settings,
        garments,
        outfits,
        limit: MAX_SUGGESTIONS,
      }),
    [nowMs, effectiveTemperatureC, garments, outfits, settings],
  );

  const onWearSuggestion = async (s: Suggestion): Promise<void> => {
    if (wearing) return;
    setWearing(true);
    try {
      await repositories.wear(
        s.garment.map((g) => g.id),
        s.outfitId,
        Date.now(),
      );
      await refresh();
    } catch {
      setFailure(t('home.error.logWear'));
    } finally {
      setWearing(false);
    }
  };

  const favoriteOutfits = [...outfits].sort(
    (a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt - a.createdAt,
  );
  const gridData: readonly (Garment | null)[] =
    garments.length % 2 === 1 ? [...garments, null] : garments;

  const onAskAi = useCallback(async (): Promise<void> => {
    if (aiLoading || weatherLoading) return;
    const current = refreshId.current;
    if (!isAiRecommenderConfigured(settings)) {
      setAiSuggestions([]);
      setAiError(t('home.ai.noKey'));
      return;
    }
    const apt = eligibleGarments(garments, { temperatureC: effectiveTemperatureC }, settings);
    if (apt.length === 0) {
      setAiSuggestions([]);
      setAiError(t('home.ai.noItems'));
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const replies = await fetchAiOutfitSuggestions(
        apt.map((g) => ({ name: g.name, category: g.category, warmth: g.warmth })),
        effectiveTemperatureC,
        settings,
      );
      if (current !== refreshId.current) return;
      const shown = replies.slice(0, AI_REC_MAX_SUGGESTIONS);
      setAiSuggestions(shown);
    } catch (err) {
      if (current !== refreshId.current) return;
      setAiSuggestions([]);
      setAiError(err instanceof Error ? err.message : t('ai.error.couldNotGet'));
    } finally {
      if (current === refreshId.current) setAiLoading(false);
    }
  }, [aiLoading, weatherLoading, settings, garments, effectiveTemperatureC, t]);

  return (
    <View style={styles.root}>
      <Header
        title="Outfita"
        actionIcon="sliders"
        onActionPress={() => {
          navigation.navigate('Settings');
        }}
        actionAccessibilityLabel={t('common.settings')}
        actionTestID="home-settings"
        secondaryActionIcon="plus"
        onSecondaryActionPress={() => {
          navigation.navigate('AddGarment');
        }}
        secondaryActionAccessibilityLabel={t('add.title')}
        secondaryActionTestID="home-add-garment"
      />

      <FlatList
        ref={listRef}
        data={gridData}
        keyExtractor={(g) => (g === null ? 'grid-spacer' : g.id)}
        numColumns={2}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollOffset.current = event.nativeEvent.contentOffset.y;
        }}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.list}
        renderItem={({ item }) =>
          item === null ? (
            <View style={styles.gridCell} />
          ) : (
            <View style={styles.gridCell}>
              <Card
                variant="interactive"
                onPress={() => {
                  navigation.navigate('GarmentDetail', { garmentId: item.id });
                }}
                accessibilityLabel={item.name}
                style={styles.garmentCard}>
                <Image source={{ uri: item.imageUri }} style={garmentThumb(theme)} />
                <View style={styles.garmentText}>
                  <Text style={styles.garmentName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.garmentMeta} numberOfLines={1}>
                    {categoryLabel(t, item.category)} ·{' '}
                    {t('common.wears', { count: item.wearCount })}
                    {item.inLaundry ? ` · ${t('common.inLaundry')}` : ''}
                  </Text>
                </View>
              </Card>
            </View>
          )
        }
        ListHeaderComponent={
          <View style={styles.headerGap}>
            {!!failure && <Text style={styles.error}>{failure}</Text>}
            {garments.length === 0 ? (
              <EmptyState
                icon={<HangerIcon size={48} color={theme.colors.onBgFaint} />}
                title={t('home.empty.title')}
                message={t('home.empty.message')}
                ctaLabel={t('add.title')}
                onCtaPress={() => {
                  navigation.navigate('AddGarment');
                }}
                testID="home-empty"
              />
            ) : (
              <View>
                <View style={styles.sectionHeader}>
                  <Text style={styles.section}>{t('home.today')}</Text>
                </View>
                <View style={styles.weatherRow}>
                  <CloudIcon size={15} color={theme.colors.onBgMuted} />
                  <Text style={styles.weatherText} testID="home-weather">
                    {weatherLabel}
                  </Text>
                </View>
                {suggestions.length === 0 ? (
                  <Text style={styles.hint}>
                    {garments.some((g) => g.inLaundry)
                      ? t('home.noOutfitsLaundry')
                      : t('home.noOutfitsHint')}
                  </Text>
                ) : (
                  suggestions.map((s, index) => (
                    <Card key={`${s.source}-${s.name}-${index}`} style={styles.suggestionCard}>
                      <View style={styles.suggestionNameRow}>
                        {s.favorite && <HeartIcon size={18} color={theme.colors.accent} />}
                        <Text style={styles.suggestionName}>{s.name}</Text>
                      </View>
                      <Text style={styles.suggestionMeta}>
                        {t('home.suggestion.meta', {
                          min: minWarmth,
                          max: maxWarmth,
                          temp: Math.round(effectiveTemperatureC),
                        })}
                        {' · '}
                        {s.plannedToday
                          ? t('home.suggestion.planned')
                          : s.source === 'saved'
                          ? s.favorite
                            ? t('home.suggestion.favorite')
                            : t('home.suggestion.saved')
                          : t('home.suggestion.generated')}
                      </Text>
                      <View style={styles.thumbRow}>
                        {s.garment.map((g) => (
                          <Image
                            key={g.id}
                            source={{ uri: g.imageUri }}
                            style={suggestionThumb(theme)}
                          />
                        ))}
                      </View>
                      <WearButton
                        items={s.garment}
                        outfit={outfits.find((item) => item.id === s.outfitId)}
                        label={t('home.wearToday')}
                        onWear={() => onWearSuggestion(s)}
                        disabled={wearing}
                        testID={`home-wear-${index}`}
                      />
                    </Card>
                  ))
                )}

                <View style={styles.aiBlock}>
                  <View style={styles.aiHeaderRow}>
                    <SparklesIcon size={15} color={theme.colors.accent} />
                    <Text style={styles.aiLabel}>AI</Text>
                  </View>
                  <Button
                    variant="secondary"
                    label={aiLoading ? t('home.ai.loading') : t('home.ai.button')}
                    onPress={() => {
                      if (isAiRecommenderConfigured(settings)) setConfirmAi(true);
                      else void onAskAi();
                    }}
                    disabled={aiLoading || weatherLoading}
                    accessibilityLabel={t('home.ai.button')}
                    testID="home-ask-ai"
                  />
                  {aiError !== null && (
                    <Card style={styles.aiErrorCard} accent="danger">
                      <Text style={styles.aiErrorText} testID="home-ai-error">
                        {aiError}
                      </Text>
                    </Card>
                  )}
                  {aiSuggestions.map((s, index) => (
                    <Card key={`ai-${index}-${s.title}`} style={styles.aiCard} accent="accent">
                      <View style={styles.suggestionNameRow}>
                        <SparklesIcon size={16} color={theme.colors.accent} />
                        <Text style={styles.suggestionName}>{s.title}</Text>
                        <Text style={styles.aiBadge} accessibilityLabel={t('home.ai.badgeA11y')}>
                          AI
                        </Text>
                      </View>
                      <Text style={styles.aiItems}>{s.items.join(' · ')}</Text>
                      {s.reason.length > 0 && <Text style={styles.suggestionMeta}>{s.reason}</Text>}
                      <AiReport feature="outfit" />
                    </Card>
                  ))}
                </View>

                <View style={styles.calendarBlock} collapsable={false} ref={calendarBlockRef}>
                  <WardrobeCalendar
                    garments={garments}
                    outfits={outfits}
                    settings={settings}
                    onExpanded={onCalendarExpanded}
                    undo={async (time) => {
                      await repositories.undoWear(time);
                      await refresh();
                    }}
                    save={async (outfit) => {
                      await repositories.outfitRepository.save(outfit);
                      setOutfits((previous) =>
                        previous.map((o) => (o.id === outfit.id ? outfit : o)),
                      );
                    }}
                  />
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.section}>{t('home.wardrobe')}</Text>
                </View>
              </View>
            )}
          </View>
        }
        ListFooterComponent={
          <View style={styles.footerGap}>
            <View style={[styles.sectionHeader, styles.outfitsHeader]}>
              <Text style={styles.section}>{t('home.outfits')}</Text>
              <Button
                variant="ghost"
                label={t('home.new')}
                onPress={() => {
                  navigation.navigate('OutfitEditor');
                }}
                testID="home-new-outfit"
              />
            </View>
            {favoriteOutfits.length === 0 ? (
              <Text style={styles.hint}>{t('home.noOutfits')}</Text>
            ) : (
              favoriteOutfits.map((o) => (
                <Card
                  key={o.id}
                  style={styles.outfitCard}
                  accent={o.favorite ? 'accent' : 'none'}
                  variant="interactive"
                  onPress={() => {
                    navigation.navigate('OutfitEditor', { outfitId: o.id });
                  }}
                  accessibilityLabel={t('home.editOutfitA11y', { name: o.name })}
                  testID={`home-outfit-${o.id}`}>
                  <View style={styles.outfitRow}>
                    <View style={styles.outfitText}>
                      <View style={styles.suggestionNameRow}>
                        {o.favorite && <HeartIcon size={16} color={theme.colors.accent} />}
                        <Text style={styles.outfitName}>{o.name}</Text>
                      </View>
                      <Text style={styles.garmentMeta}>
                        {t('common.items', { count: o.garmentIds.length })} ·{' '}
                        {t('common.wears', { count: o.wearCount })}
                      </Text>
                    </View>
                    <ChevronRightIcon size={18} color={theme.colors.onBgFaint} />
                  </View>
                </Card>
              ))
            )}
            <View style={styles.bottomPadding} />
          </View>
        }
      />
      <AiConsent
        photo={false}
        endpoint={settings?.visionBaseUrl ?? ''}
        visible={confirmAi}
        onCancel={() => setConfirmAi(false)}
        onSend={() => {
          setConfirmAi(false);
          void onAskAi();
        }}
      />
    </View>
  );
}

function suggestionThumb(theme: Theme) {
  return {
    width: 72,
    height: 72,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.skeleton,
  };
}

function garmentThumb(theme: Theme): React.ComponentProps<typeof Image>['style'] {
  return {
    width: '100%',
    aspectRatio: 1,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.skeleton,
  };
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.bg,
    },
    list: {
      paddingHorizontal: theme.spacing[4],
    },
    headerGap: {
      paddingTop: theme.spacing[3],
    },
    footerGap: {
      paddingTop: theme.spacing[4],
    },
    gridRow: {
      gap: theme.spacing[3],
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.spacing[4],
    },
    outfitsHeader: {
      marginTop: 0,
    },
    section: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
    },
    weatherRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
      marginTop: theme.spacing[1],
    },
    weatherText: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
      flex: 1,
    },
    hint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      marginTop: theme.spacing[2],
    },
    error: {
      ...theme.typography.body,
      color: theme.colors.danger,
      marginBottom: theme.spacing[2],
    },
    suggestionCard: {
      padding: theme.spacing[3],
      marginTop: theme.spacing[3],
      gap: theme.spacing[2],
    },
    suggestionName: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      flex: 1,
    },
    suggestionNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    suggestionMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    thumbRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    garmentCard: {
      marginTop: theme.spacing[3],
      padding: theme.spacing[2],
      gap: theme.spacing[2],
    },
    gridCell: {
      flex: 1,
    },
    garmentText: {
      paddingHorizontal: theme.spacing[1],
      paddingBottom: theme.spacing[1],
      gap: 2,
    },
    garmentName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    garmentMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    outfitCard: {
      padding: theme.spacing[3],
      marginTop: theme.spacing[2],
    },
    outfitRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    outfitText: {
      flex: 1,
      gap: 2,
    },
    outfitName: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      flex: 1,
    },
    bottomPadding: {
      height: theme.spacing[6],
    },
    aiBlock: {
      gap: theme.spacing[2],
      marginTop: theme.spacing[4],
    },
    aiHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    aiLabel: {
      ...theme.typography.label,
      color: theme.colors.onBgMuted,
    },
    aiErrorCard: {
      gap: theme.spacing[1],
      padding: theme.spacing[3],
    },
    aiErrorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    aiCard: {
      gap: theme.spacing[2],
      padding: theme.spacing[3],
    },
    aiBadge: {
      ...theme.typography.caption,
      color: theme.colors.accent,
      fontWeight: '700',
    },
    aiItems: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    calendarBlock: {
      marginTop: theme.spacing[4],
    },
  });
