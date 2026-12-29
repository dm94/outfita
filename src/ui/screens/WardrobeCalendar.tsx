import React, { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import type { AppSettings, Garment, Outfit } from '../../domain/types';
import { latestUsage, dateKey, weekFrom, usageCalendar, togglePlan } from '../../domain/wardrobe';
import { eligibleGarments } from '../../domain/recommendation';
import { weeklyForecast } from '../../services/weeklyForecast';
import { useTheme } from '../theme/useTheme';
import { BottomSheet, Button, Card, Chip } from '../components';

interface Props {
  garments: readonly Garment[];
  outfits: readonly Outfit[];
  settings: AppSettings;
  undo: (time: number) => Promise<void>;
  save: (outfit: Outfit) => Promise<void>;
}

export function WardrobeCalendar({ garments, outfits, settings, save, undo }: Props) {
  const {
    theme: { colors },
  } = useTheme();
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
      setError('Could not update your calendar.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 10 }}>
      <Button
        variant="secondary"
        label={open ? 'Close calendar' : 'Weekly plan and wear history'}
        onPress={() => {
          select(new Date());
          setOpen(!open);
        }}
      />
      {open && (
        <Card>
          <View style={{ gap: 12 }}>
            <Text style={{ color: colors.onBg, fontSize: 18, fontWeight: '700' }}>
              Next seven days
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {weekFrom(new Date()).map((day) => {
                const id = dateKey(day);
                const planned = outfits.some((o) => o.plannedDates?.includes(id));
                return (
                  <Chip
                    key={id}
                    label={
                      day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }) +
                      (planned ? ' ✓' : '')
                    }
                    variant={key === id ? 'selected' : 'default'}
                    onPress={() => select(day)}
                  />
                );
              })}
            </View>
            <Text style={{ color: colors.onBgMuted }}>
              {temp === undefined
                ? latitude === null || longitude === null
                  ? 'Set your location in Settings to see the forecast.'
                  : 'Forecast unavailable'
                : 'Forecast high of ' + Math.round(temp) + ' °C · Open-Meteo'}
            </Text>
            <Text style={{ color: colors.onBg }}>
              Select outfits for {selected.toLocaleDateString('en-GB')}. Tap again to remove them.
            </Text>
            {outfits.length === 0 && (
              <Text style={{ color: colors.onBgMuted }}>Save an outfit to start planning.</Text>
            )}
            {outfits.map((o) => {
              const planned = o.plannedDates?.includes(key);
              const ready = o.garmentIds.every((id) => available.has(id));
              const fits = o.garmentIds.every((id) => suitable.has(id));
              return (
                <Chip
                  key={o.id}
                  variant={planned ? 'selected' : 'default'}
                  disabled={busy || (!planned && !ready)}
                  label={
                    (planned ? '✓ ' : '') +
                    o.name +
                    (!ready
                      ? ' · Items unavailable'
                      : temp === undefined
                      ? ''
                      : fits
                      ? ' · Suitable'
                      : ' · Check warmth')
                  }
                  onPress={() => {
                    void toggle(o);
                  }}
                />
              );
            })}
            {!!error && <Text style={{ color: colors.danger }}>{error}</Text>}
            <Text style={{ color: colors.onBg, fontSize: 18, fontWeight: '700' }}>
              Wear history
            </Text>
            {latest && (
              <Button
                variant="ghost"
                label="Undo last wear"
                disabled={busy}
                onPress={() => setPending(latest)}
              />
            )}
            {pending && (
              <BottomSheet visible title="Undo the last wear?" onClose={() => setPending(null)}>
                <View style={{ paddingHorizontal: 16, gap: 12 }}>
                  <Text style={{ color: colors.onBg }} numberOfLines={5}>
                    {new Date(pending.time).toLocaleString('en-GB')} · {pending.names.join(' · ')}
                  </Text>
                  <Button
                    label="Undo"
                    variant="destructive"
                    onPress={async () => {
                      setBusy(true);
                      setError('');
                      setPending(null);
                      try {
                        await undo(pending.time);
                      } catch {
                        setError('Could not undo this wear. Check your history.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  <Button label="Cancel" variant="ghost" onPress={() => setPending(null)} />
                </View>
              </BottomSheet>
            )}
            {history.size === 0 && (
              <Text style={{ color: colors.onBgMuted }}>Your wear history will appear here.</Text>
            )}
            {Array.from(history.keys())
              .sort()
              .reverse()
              .map((day) => (
                <View key={day}>
                  <Text style={{ color: colors.onBg, fontWeight: '600' }}>
                    {day.split('-').reverse().join('/')}
                  </Text>
                  <Text style={{ color: colors.onBgMuted }}>{history.get(day)?.join(' · ')}</Text>
                </View>
              ))}
          </View>
        </Card>
      )}
    </View>
  );
}
