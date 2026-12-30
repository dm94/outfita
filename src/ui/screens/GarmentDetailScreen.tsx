import { parsePrice, costPerWear } from '../../domain/wardrobe';
import { WearButton } from './WearButton';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import {
  markGarmentWorn,
  validateGarment,
  type Garment,
  type GarmentCategory,
  type GarmentColor,
  type GarmentWarmth,
} from '../../domain';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Chip, Header, TextInput, Toast } from '../components';
import {
  categoryLabel,
  categoryOptions,
  colorOptions,
  warmthLabel,
  warmthOptions,
  colorsLabel,
  colorSwatch,
} from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

interface DetailForm {
  readonly name: string;
  readonly category: GarmentCategory;
  readonly colors: readonly GarmentColor[];
  readonly warmth: GarmentWarmth;
}

function toForm(g: Garment): DetailForm {
  return { name: g.name, category: g.category, colors: g.colors, warmth: g.warmth };
}

export function GarmentDetailScreen({
  route,
  navigation,
}: RootStackScreenProps<'GarmentDetail'>): React.JSX.Element {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const styles = makeStyles(theme);
  const { garmentId } = route.params;

  const [garment, setGarment] = useState<Garment | null>(null);
  const [form, setForm] = useState<DetailForm | null>(null);
  const [price, setPrice] = useState('');
  const [laundry, setLaundry] = useState(false);
  const priceCents = parsePrice(price);
  const [tagsText, setTagsText] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [writeError, setWriteError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) clearTimeout(toastTimer.current);
    };
  }, []);

  const load = useCallback(async (): Promise<Garment | null> => {
    const g = await repositories.garmentRepository.getById(garmentId);
    setGarment(g);
    setLaundry(g?.inLaundry ?? false);
    setPrice(g?.priceCents == null ? '' : (g.priceCents / 100).toFixed(2));
    setForm(g !== null ? toForm(g) : null);
    setTagsText(g !== null ? g.tags.join(', ') : '');
    return g;
  }, [garmentId]);

  useEffect(() => {
    let cancelled = false;
    void load().then((g) => {
      if (!cancelled && g === null) {
        navigation.goBack();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load, navigation]);

  if (garment === null || form === null) {
    return <View style={[styles.root, { backgroundColor: theme.colors.bg }]} />;
  }

  const patch = (p: Partial<DetailForm>): void => {
    setForm((f) => (f === null ? f : { ...f, ...p }));
  };

  const parseTags = (): readonly string[] =>
    tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);

  const edited: Garment = {
    ...garment,
    inLaundry: laundry,
    priceCents: priceCents ?? null,
    name: form.name,
    category: form.category,
    colors: form.colors,
    warmth: form.warmth,
    tags: parseTags(),
    updatedAt: Date.now(),
  };
  const validation = validateGarment(edited);
  const canSave = validation.valid && priceCents !== undefined && !saving;

  const flash = (message: string, error = false): void => {
    setToast({ message, error });
    if (toastTimer.current !== null) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const onSave = async (): Promise<void> => {
    if (!canSave) return;
    setWriteError('');
    setSaving(true);
    try {
      if (!validateGarment(edited).valid) return;
      await repositories.garmentRepository.save(edited);
      setGarment(edited);
    } catch {
      flash(t('detail.error.save'), true);
      return;
    } finally {
      setSaving(false);
    }
    flash(t('detail.saved'));
  };

  const onMarkWorn = async (): Promise<void> => {
    if (!canSave || laundry) return;
    setSaving(true);
    try {
      const worn = markGarmentWorn(edited, Date.now());
      await repositories.garmentRepository.save(worn);
      setGarment(worn);
      flash(t('detail.wearLogged'));
    } catch {
      flash(t('detail.error.logWear'), true);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (): Promise<void> => {
    setSaving(true);
    try {
      await repositories.garmentRepository.remove(garment.id);
    } catch {
      setWriteError(t('detail.error.delete'));
      return;
    } finally {
      setSaving(false);
    }

    navigation.goBack();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <Header
        title={garment.name}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.imageCard, { backgroundColor: theme.colors.surface }]}>
          <Image resizeMode="contain" source={{ uri: garment.imageUri }} style={styles.image} />
        </View>
        <Text style={[styles.meta, { color: theme.colors.onBgFaint }]}>
          {categoryLabel(t, garment.category)} · {colorsLabel(t, garment.colors)} ·{' '}
          {warmthLabel(t, garment.warmth)} · {t('common.wears', { count: garment.wearCount })}
        </Text>

        <TextInput
          label={t('common.name')}
          value={form.name}
          onChangeText={(name) => {
            patch({ name });
          }}
        />

        <Text style={styles.section}>{t('common.category')}</Text>
        <View style={styles.chipRow}>
          {categoryOptions(t).map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              variant={form.category === option.value ? 'selected' : 'default'}
              onPress={() => {
                patch({ category: option.value });
              }}
            />
          ))}
        </View>

        <Text style={styles.section}>{t('common.colors')}</Text>
        <View style={styles.chipRow}>
          {colorOptions(t).map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              swatch={colorSwatch(option.value, theme.mode)}
              variant={form.colors.includes(option.value) ? 'selected' : 'default'}
              onPress={() => {
                const has = form.colors.includes(option.value);
                patch({
                  colors: has
                    ? form.colors.filter((c) => c !== option.value)
                    : [...form.colors, option.value],
                });
              }}
            />
          ))}
        </View>

        <Text style={styles.section}>{t('common.warmth')}</Text>
        <View style={styles.chipRow}>
          {warmthOptions(t).map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              variant={form.warmth === option.value ? 'selected' : 'default'}
              onPress={() => {
                patch({ warmth: option.value });
              }}
            />
          ))}
        </View>

        <TextInput
          label={t('detail.tags')}
          value={tagsText}
          onChangeText={setTagsText}
          placeholder={t('detail.tagsPlaceholder')}
        />

        <TextInput
          label={t('add.price')}
          type="numeric"
          value={price}
          onChangeText={setPrice}
          error={priceCents === undefined ? t('detail.invalidPrice') : undefined}
        />
        {costPerWear(priceCents, garment.wearCount) && (
          <Text style={{ color: theme.colors.onBg }}>
            {costPerWear(priceCents, garment.wearCount)}
          </Text>
        )}
        <Chip
          label={laundry ? t('detail.inLaundryChip') : t('detail.availableChip')}
          variant={laundry ? 'selected' : 'default'}
          onPress={() => setLaundry(!laundry)}
        />
        {garment.lastWornAt !== null && (
          <Card>
            <Text style={[styles.meta, { color: theme.colors.onBgMuted }]}>
              {t('detail.lastWorn', {
                date: new Date(garment.lastWornAt).toLocaleDateString(locale),
              })}
            </Text>
          </Card>
        )}

        {!!writeError && <Text style={{ color: theme.colors.danger }}>{writeError}</Text>}
        <View style={styles.footer}>
          <WearButton
            items={[garment]}
            label={t('detail.wearToday')}
            disabled={!canSave || laundry}
            onWear={onMarkWorn}
            testID="garment-detail-wear"
          />
          <Button
            label={saving ? t('common.saving') : t('common.saveChanges')}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave}
            testID="garment-detail-save"
          />
          <Button
            disabled={saving}
            label={t('detail.delete')}
            variant="destructive"
            onPress={() => {
              setConfirming(true);
            }}
            testID="garment-detail-delete"
          />
        </View>
      </ScrollView>
      <BottomSheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title={t('detail.delete')}>
        <Text style={{ color: theme.colors.onBg }}>
          {t('detail.deleteConfirm', { name: garment.name })}
        </Text>
        <Button
          label={t('common.delete')}
          variant="destructive"
          onPress={() => {
            setConfirming(false);
            void onDelete();
          }}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirming(false)} />
      </BottomSheet>
      <Toast
        visible={toast !== null}
        message={toast?.message ?? ''}
        variant={toast?.error ? 'error' : 'success'}
      />
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.bg },
    body: {
      padding: theme.spacing[4],
      gap: theme.spacing[3],
      marginTop: theme.spacing[3],
    },
    imageCard: {
      borderRadius: theme.radius.md,
      overflow: 'hidden',
      aspectRatio: 1.6,
    },
    image: { width: '100%', height: '100%' },
    meta: {
      ...theme.typography.caption,
    },
    section: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    footer: {
      gap: theme.spacing[3],
      marginTop: theme.spacing[4],
      marginBottom: theme.spacing[5],
    },
  });
