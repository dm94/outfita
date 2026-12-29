import { AiReport } from '../components/AiReport';
import { AiConsent } from '../components/AiConsent';
import { WardrobeCalendar } from './WardrobeCalendar';
import { thermalFeel, warmthRangeFor } from '../../domain/recommendation';
import { WearButton } from './WearButton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, StyleSheet, Text, View, type ImageStyle } from 'react-native';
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
import { CloudIcon, HangerIcon, HeartIcon, SparklesIcon } from '../components/icons';
import { CATEGORY_LABEL } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';

const FALLBACK_TEMPERATURE_C = 20;

const MAX_SUGGESTIONS = 3;

export function HomeScreen({ navigation }: RootStackScreenProps<'Home'>): React.JSX.Element {
  const { theme } = useTheme();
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
      refresh().catch(() =>
        setFailure('Could not load your wardrobe. Check your backups in Settings.'),
      );
    };
    const unsub = navigation.addListener('focus', focusRefresh);
    focusRefresh();
    return () => {
      refreshId.current += 1;
      unsub();
    };
  }, [refresh, navigation]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const effectiveTemperatureC = weather?.temperatureC ?? FALLBACK_TEMPERATURE_C;
  const weatherLabel = useMemo(() => {
    const temp = `${effectiveTemperatureC.toFixed(1).replace(/\.0$/, '')} °C`;
    if (weather !== null) return `${temp} · current weather`;
    if (weatherLoading) return 'Checking the weather…';
    if (settings.latitude !== null && settings.longitude !== null)
      return temp + ' · weather unavailable';
    return `${temp} · default (set your location in Settings)`;
  }, [weather, weatherLoading, settings.latitude, settings.longitude, effectiveTemperatureC]);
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
      setFailure('Could not log this wear. Check your history before trying again.');
    } finally {
      setWearing(false);
    }
  };

  const favoriteOutfits = [...outfits].sort(
    (a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt - a.createdAt,
  );

  const onAskAi = useCallback(async (): Promise<void> => {
    if (aiLoading || weatherLoading) return;
    const current = refreshId.current;
    if (!isAiRecommenderConfigured(settings)) {
      setAiSuggestions([]);
      setAiError('Add your API key in Settings for AI suggestions.');
      return;
    }
    const apt = eligibleGarments(garments, { temperatureC: effectiveTemperatureC }, settings);
    if (apt.length === 0) {
      setAiSuggestions([]);
      setAiError('No items match this temperature. Try adding more items.');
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
      setAiError(err instanceof Error ? err.message : 'Could not get outfit suggestions.');
    } finally {
      if (current === refreshId.current) setAiLoading(false);
    }
  }, [aiLoading, weatherLoading, settings, garments, effectiveTemperatureC]);

  return (
    <View style={styles.root}>
      <Header
        title="Outfita"
        actionIcon="sliders"
        onActionPress={() => {
          navigation.navigate('Settings');
        }}
        actionAccessibilityLabel="Settings"
        actionTestID="home-settings"
        secondaryActionIcon="plus"
        onSecondaryActionPress={() => {
          navigation.navigate('AddGarment');
        }}
        secondaryActionAccessibilityLabel="Add item"
        secondaryActionTestID="home-add-garment"
      />

      <FlatList
        data={garments}
        keyExtractor={(g) => g.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Card
            variant="interactive"
            onPress={() => {
              navigation.navigate('GarmentDetail', { garmentId: item.id });
            }}
            style={styles.garmentCard}>
            <View style={styles.garmentRow}>
              <Image source={{ uri: item.imageUri }} style={garmentThumb(theme)} />
              <View style={styles.garmentText}>
                <Text style={styles.garmentName}>{item.name}</Text>
                <Text style={styles.garmentMeta}>
                  {CATEGORY_LABEL[item.category]} · {item.wearCount} wear
                  {item.wearCount === 1 ? '' : 's'}
                  {item.inLaundry ? ' · In laundry' : ''}
                </Text>
              </View>
            </View>
          </Card>
        )}
        ListHeaderComponent={
          <View style={styles.headerGap}>
            {!!failure && <Text style={{ color: theme.colors.danger }}>{failure}</Text>}
            {garments.length > 0 && (
              <WardrobeCalendar
                garments={garments}
                outfits={outfits}
                settings={settings}
                undo={async (time) => {
                  await repositories.undoWear(time);
                  await refresh();
                }}
                save={async (outfit) => {
                  await repositories.outfitRepository.save(outfit);
                  setOutfits((previous) => previous.map((o) => (o.id === outfit.id ? outfit : o)));
                }}
              />
            )}
            {garments.length === 0 ? (
              <EmptyState
                icon={<HangerIcon size={48} color={theme.colors.onBgFaint} />}
                title="Your wardrobe is empty"
                message="Add your first item with a photo to get outfit suggestions."
                ctaLabel="Add item"
                onCtaPress={() => {
                  navigation.navigate('AddGarment');
                }}
                testID="home-empty"
              />
            ) : (
              <View>
                <View style={styles.sectionHeader}>
                  <Text style={styles.section}>Today</Text>
                  <View style={styles.weatherRow}>
                    <CloudIcon size={14} color={theme.colors.onBgFaint} />
                    <Text style={styles.sectionHint} testID="home-weather">
                      {weatherLabel}
                    </Text>
                  </View>
                </View>
                {suggestions.length === 0 ? (
                  <Text style={styles.hint}>
                    {garments.some((g) => g.inLaundry)
                      ? 'No outfits available today. Check which items are in the laundry.'
                      : 'Save an outfit or pair a top and bottoms or a dress with suitable shoes.'}
                  </Text>
                ) : (
                  suggestions.map((s, index) => (
                    <Card key={`${s.source}-${s.name}-${index}`} style={styles.suggestionCard}>
                      <View style={styles.suggestionNameRow}>
                        {s.favorite && <HeartIcon size={18} color={theme.colors.accent} />}
                        <Text style={styles.suggestionName}>{s.name}</Text>
                      </View>
                      <Text style={styles.hint}>
                        Warmth {minWarmth}–{maxWarmth} for {Math.round(effectiveTemperatureC)} °C ·{' '}
                        {s.plannedToday
                          ? 'Planned for today'
                          : s.source === 'saved'
                          ? s.favorite
                            ? 'Available favorite'
                            : 'Saved outfit'
                          : 'Based on when you last wore these items'}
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
                        label="Wear today"
                        onWear={() => onWearSuggestion(s)}
                        disabled={wearing}
                        testID={`home-wear-${index}`}
                      />
                    </Card>
                  ))
                )}

                <View style={styles.aiBlock}>
                  <View style={styles.aiHeaderRow}>
                    <SparklesIcon size={16} color={theme.colors.accent} />
                    <Text style={styles.sectionHint}>AI</Text>
                  </View>
                  <Button
                    variant="secondary"
                    label={aiLoading ? 'Getting suggestions…' : 'Suggest an outfit with AI'}
                    onPress={() => {
                      if (isAiRecommenderConfigured(settings)) setConfirmAi(true);
                      else void onAskAi();
                    }}
                    disabled={aiLoading || weatherLoading}
                    accessibilityLabel="Get AI outfit suggestions"
                    testID="home-ask-ai"
                  />
                  {aiError !== null && (
                    <Card style={styles.aiErrorCard} accent="accent">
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
                        <Text style={styles.aiBadge} accessibilityLabel="Suggested by AI">
                          AI
                        </Text>
                      </View>
                      <Text style={styles.aiItems}>{s.items.join(' · ')}</Text>
                      {s.reason.length > 0 && <Text style={styles.suggestionMeta}>{s.reason}</Text>}
                      <AiReport feature="outfit" />
                    </Card>
                  ))}
                </View>
                <View style={[styles.sectionHeader, styles.newSection]}>
                  <Text style={styles.section}>Wardrobe</Text>
                </View>
              </View>
            )}
          </View>
        }
        ListFooterComponent={
          <View style={styles.headerGap}>
            <View style={styles.sectionHeader}>
              <Text style={styles.section}>Outfits</Text>
              <Button
                variant="ghost"
                label="New"
                onPress={() => {
                  navigation.navigate('OutfitEditor');
                }}
                testID="home-new-outfit"
              />
            </View>
            {favoriteOutfits.length === 0 ? (
              <Text style={styles.hint}>
                Combine items from your wardrobe to create your first outfit.
              </Text>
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
                  accessibilityLabel={`Edit outfit ${o.name}`}
                  testID={`home-outfit-${o.id}`}>
                  <Text style={styles.outfitName}>{o.name}</Text>
                  <Text style={styles.garmentMeta}>
                    {o.garmentIds.length} item{o.garmentIds.length === 1 ? '' : 's'} · {o.wearCount}{' '}
                    wear{o.wearCount === 1 ? '' : 's'}
                  </Text>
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

function suggestionThumb(theme: Theme): ImageStyle {
  return {
    width: 64,
    height: 64,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.skeleton,
  };
}

function garmentThumb(theme: Theme): ImageStyle {
  return {
    width: 56,
    height: 56,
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
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    newSection: {
      marginTop: theme.spacing[4],
    },
    section: {
      ...theme.typography.h2,
      color: theme.colors.onBg,
    },
    sectionHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
    weatherRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[1],
    },
    hint: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
      marginTop: theme.spacing[2],
    },
    suggestionCard: {
      padding: theme.spacing[3],
      marginTop: theme.spacing[2],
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
    thumbRow: {
      flexDirection: 'row',
      gap: theme.spacing[2],
    },
    garmentCard: {
      marginTop: theme.spacing[2],
      padding: theme.spacing[3],
    },
    garmentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    garmentText: {
      flex: 1,
    },
    garmentName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    garmentMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
    outfitCard: {
      padding: theme.spacing[3],
      marginTop: theme.spacing[2],
    },
    outfitName: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
    },
    bottomPadding: {
      height: theme.spacing[6],
    },
    aiBlock: {
      gap: theme.spacing[2],
      marginTop: theme.spacing[2],
    },
    aiHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    aiErrorCard: {
      gap: theme.spacing[1],
    },
    aiErrorText: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    aiCard: {
      gap: theme.spacing[2],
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
    suggestionMeta: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
  });
