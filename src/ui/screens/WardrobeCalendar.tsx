import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AppSettings, Garment, Outfit } from '../../domain/types';
import { latestUsage, dateKey, weekFrom, usageCalendar, togglePlan } from '../../domain/wardrobe';
import { eligibleGarments } from '../../domain/recommendation';
import { weeklyForecast } from '../../services/weeklyForecast';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Chip } from '../components';
import { CalendarIcon, CheckIcon } from '../components/icons';
import { useI18n } from '../i18n/useI18n';

interface Props {
  garments: readonly Garment[];
  outfits: readonly Outfit[];
  settings: AppSettings;
  undo: (time: number) => Promise<void>;
  save: (outfit: Outfit) => Promise<void>;
  onExpanded?: () => void;
}

export function WardrobeCalendar({ garments, outfits, settings, save, undo, onExpanded }: Props) {
  const { theme } = useTheme();
  const { colors } = theme;
  const styles = makeStyles(theme);
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [selected, select] = useState(new Date());
  const [forecast, setForecast] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<ReturnType<typeof latestUsage>>(null);
  const latest = useMemo(() => latestUsage([...outfits, ...garments]), [outfits, garments]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { latitude, longitude } = settings;
  useEffect(() => {
    let active = true;
    setForecast({});
    if (open && latitude !== null && longitude !== null) {
      weeklyForecast(latitude, longitude).then((data) => {
        if (active) setForecast(data);
      });
    }
    return () => {
      active = false;
    };
  }, [open, latitude, longitude]);
  const expanding = React.useRef(false);
  const history = useMemo(() => usageCalendar([...outfits, ...garments]), [outfits, garments]);
  const key = dateKey(selected);
  const temp = forecast[key];
  const available = new Set(garments.filter((g) => !g.inLaundry).map((g) => g.id));
  const suitable = new Set(
    temp === undefined
      ? []
      : eligibleGarments(garments, { temperatureC: temp }, settings).map((g) => g.id),
  );
  const toggle = async (outfit: Outfit) => {
    setBusy(true);
    setError('');
    try {
      await save(togglePlan(outfit, key));
    } catch {
      setError(t('calendar.error.update'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View
      style={styles.wrapper}
      onLayout={() => {
        if (open && expanding.current) {
          expanding.current = false;
          onExpanded?.();
        }
      }}>
      <Button
        variant="secondary"
        icon={<CalendarIcon size={18} color={colors.primary} />}
        label={open ? t('calendar.close') : t('calendar.open')}
        onPress={() => {
          select(new Date());
          expanding.current = !open;
          setOpen(!open);
        }}
      />
      {open && (
        <Card style={styles.card}>
          <View style={styles.group}>
            <Text style={styles.groupTitle}>{t('calendar.nextDays')}</Text>
            <View style={styles.chipRow}>
              {weekFrom(new Date()).map((day) => {
                const id = dateKey(day);
                const planned = outfits.some((o) => o.plannedDates?.includes(id));
                return (
                  <Chip
                    key={id}
                    label={day.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })}
                    variant={key === id ? 'selected' : 'default'}
                    dot={planned && key !== id ? colors.accent : undefined}
                    onPress={() => select(day)}
                  />
                );
              })}
            </View>
            <Text style={styles.muted}>
              {temp === undefined
                ? latitude === null || longitude === null
                  ? t('calendar.forecast.setLocation')
                  : t('calendar.forecast.unavailable')
                : t('calendar.forecast.high', { temp: Math.round(temp) })}
            </Text>
          </View>

          <View style={styles.group}>
            <Text style={styles.body}>
              {t('calendar.selectFor', { date: selected.toLocaleDateString(locale) })}
            </Text>
            {outfits.length === 0 && <Text style={styles.muted}>{t('calendar.emptyOutfits')}</Text>}
            {outfits.map((o) => {
              const planned = o.plannedDates?.includes(key) ?? false;
              const ready = o.garmentIds.every((id) => available.has(id));
              const fits = o.garmentIds.every((id) => suitable.has(id));
              const status = !ready
                ? t('calendar.unavailable')
                : temp === undefined
                ? ''
                : fits
                ? t('calendar.suitable')
                : t('calendar.checkWarmth');
              const disabled = busy || (!planned && !ready);
              return (
                <Pressable
                  key={o.id}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected: planned, disabled }}
                  onPress={() => {
                    void toggle(o);
                  }}
                  style={({ pressed }) => [
                    styles.outfitOption,
                    planned && styles.outfitOptionSelected,
                    { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
                  ]}>
                  <View style={[styles.check, planned && styles.checkSelected]}>
                    {planned && <CheckIcon size={13} color={colors.onPrimary} />}
                  </View>
                  <View style={styles.optionText}>
                    <Text style={styles.optionName}>{o.name}</Text>
                    {status.length > 0 && (
                      <Text
                        style={[
                          styles.optionStatus,
                          ready && temp !== undefined && fits ? styles.statusGood : null,
                        ]}>
                        {status}
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}
            {!!error && <Text style={styles.error}>{error}</Text>}
          </View>

          <View style={styles.group}>
            <View style={styles.historyHeader}>
              <Text style={[styles.groupTitle, styles.historyTitle]}>
                {t('calendar.wearHistory')}
              </Text>
              {latest && (
                <Button
                  variant="ghost"
                  label={t('calendar.undoLast')}
                  disabled={busy}
                  onPress={() => setPending(latest)}
                />
              )}
            </View>
            {history.size === 0 && <Text style={styles.muted}>{t('calendar.historyEmpty')}</Text>}
            {Array.from(history.keys())
              .sort()
              .reverse()
              .map((day) => (
                <View key={day} style={styles.historyRow}>
                  <Text style={styles.historyDate}>{day.split('-').reverse().join('/')}</Text>
                  <Text style={styles.muted}>{history.get(day)?.join(' Â· ')}</Text>
                </View>
              ))}
          </View>
        </Card>
      )}
      {pending && (
        <BottomSheet visible title={t('calendar.undoTitle')} onClose={() => setPending(null)}>
          <Text style={styles.body} numberOfLines={5}>
            {new Date(pending.time).toLocaleString(locale)} Â· {pending.names.join(' Â· ')}
          </Text>
          <Button
            label={t('calendar.undo')}
            variant="destructive"
            onPress={async () => {
              setBusy(true);
              setError('');
              setPending(null);
              try {
                await undo(pending.time);
              } catch {
                setError(t('calendar.error.undo'));
              } finally {
                setBusy(false);
              }
            }}
          />
          <Button label={t('common.cancel')} variant="ghost" onPress={() => setPending(null)} />
        </BottomSheet>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    wrapper: {
      gap: theme.spacing[2],
    },
    card: {
      padding: theme.spacing[4],
    },
    group: {
      gap: theme.spacing[3],
      marginBottom: theme.spacing[4],
    },
    groupTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      flexShrink: 1,
    },
    historyHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[2],
    },
    historyTitle: {
      flex: 1,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    body: {
      ...theme.typography.body,
      color: theme.colors.onBg,
    },
    muted: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    error: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    outfitOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      borderWidth: 1,
      borderColor: theme.colors.outline,
      backgroundColor: theme.colors.surface,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[3],
      minHeight: 52,
    },
    outfitOptionSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    check: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: theme.colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primary,
    },
    optionText: {
      flex: 1,
      gap: 2,
    },
    optionName: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    optionStatus: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    statusGood: {
      color: theme.colors.primary,
    },
    historyRow: {
      gap: 2,
      paddingBottom: theme.spacing[2],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outline,
    },
    historyDate: {
      ...theme.typography.label,
      color: theme.colors.onBg,
      fontWeight: '600',
    },
  });
