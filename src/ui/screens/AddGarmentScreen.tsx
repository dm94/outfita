import { AiReport } from '../components/AiReport';
import { AiConsent } from '../components/AiConsent';
import { parsePrice, similarNames } from '../../domain/wardrobe';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import {
  createGarmentFromDraft,
  validateGarmentDraft,
  type AppSettings,
  type GarmentCategory,
  type GarmentColor,
  type Garment,
  type GarmentDraft,
  type GarmentWarmth,
} from '../../domain';
import { isVisionConfigured, recognizeGarment } from '../../services/visionClient';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { Button, Chip, Header, TextInput } from '../components';
import { PlusIcon } from '../components/icons';
import { pickImage, pickedImageToDataUri } from './pickImage';
import { categoryOptions, colorOptions, warmthOptions, colorSwatch } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

interface GarmentFormState {
  readonly imageUri: string;
  readonly name: string;
  readonly category: GarmentCategory;
  readonly tags: readonly string[];
  readonly colors: readonly GarmentColor[];
  readonly warmth: GarmentWarmth;
}

const INITIAL_FORM: GarmentFormState = {
  imageUri: '',
  name: '',
  category: 't_shirt',
  tags: [],
  colors: [],
  warmth: 1,
};

export function AddGarmentScreen({
  navigation,
}: RootStackScreenProps<'AddGarment'>): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);
  const [form, setForm] = useState<GarmentFormState>(INITIAL_FORM);
  const [price, setPrice] = useState('');
  const [inventory, setInventory] = useState<readonly Omit<Garment, 'imageUri'>[]>([]);
  const [pickError, setPickError] = useState('');
  const [saveError, setSaveError] = useState('');
  const priceCents = parsePrice(price);
  const similar = similarNames(inventory, form);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState({ photo: false, name: false, colors: false });

  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [confirmAi, setConfirmAi] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [hasAiResult, setHasAiResult] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [tagDraft, setTagDraft] = useState('');

  useEffect(() => {
    let cancelled = false;
    repositories.garmentRepository
      .listMetadata()
      .then((items) => {
        if (!cancelled) setInventory(items);
      })
      .catch(() => setSaveError(t('add.error.similar')));
    void repositories.settingsRepository.get().then((s) => {
      if (!cancelled) setSettings(s);
    });
    return () => {
      cancelled = true;
    };
  }, [t]);

  const draft: GarmentDraft = {
    name: form.name,
    imageUri: form.imageUri,
    category: form.category,
    tags: form.tags,
    colors: form.colors,
    warmth: form.warmth,
  };
  const validation = validateGarmentDraft(draft);
  const canSave = validation.valid && priceCents !== undefined && !saving && !picking && !aiLoading;

  const toggleColor = (color: GarmentColor): void => {
    setTouched((state) => ({ ...state, colors: true }));
    setForm((f) => ({
      ...f,
      colors: f.colors.includes(color) ? f.colors.filter((c) => c !== color) : [...f.colors, color],
    }));
  };

  const addTag = (): void => {
    const tag = tagDraft.trim().toLowerCase();
    if (tag.length === 0 || form.tags.includes(tag)) {
      setTagDraft('');
      return;
    }
    setForm((f) => ({ ...f, tags: [...f.tags, tag] }));
    setTagDraft('');
  };

  const removeTag = (tag: string): void => {
    setForm((f) => ({ ...f, tags: f.tags.filter((value) => value !== tag) }));
  };

  const onPickPhoto = async (): Promise<void> => {
    if (picking) return;
    setTouched((state) => ({ ...state, photo: true }));
    setPicking(true);
    setPickError('');
    setSaveError('');
    try {
      const image = await pickImage();
      if (image !== null) {
        setForm((f) => ({ ...f, imageUri: pickedImageToDataUri(image) }));
      }
    } catch {
      setPickError(t('add.error.photo'));
    } finally {
      setPicking(false);
    }
  };

  const onFillWithAi = async (): Promise<void> => {
    if (form.imageUri.length === 0 || aiLoading) {
      return;
    }
    if (settings === null || !isVisionConfigured(settings)) {
      setAiError(t('vision.error.apiKey'));
      return;
    }
    setAiError(null);
    setAiLoading(true);
    try {
      const suggestion = await recognizeGarment(form.imageUri, settings);
      setHasAiResult(true);
      const warmth = Math.min(3, Math.max(0, suggestion.warmth ?? 1)) as GarmentWarmth;
      setForm((f) => ({
        ...f,
        name: suggestion.name,
        category: suggestion.category,
        tags: suggestion.tags,
        colors: suggestion.colors,
        warmth,
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : t('add.error.aiFill'));
    } finally {
      setAiLoading(false);
    }
  };

  const onSave = async (): Promise<void> => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (!validation.valid) return;
      await repositories.garmentRepository.save({ ...createGarmentFromDraft(draft), priceCents });
    } catch {
      setSaveError(t('add.error.save'));
      return;
    } finally {
      setSaving(false);
    }
    navigation.goBack();
  };

  const photoError =
    pickError ||
    (touched.photo ? validation.issues.find((i) => i.field === 'imageUri')?.message : undefined);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <Header
        title={t('add.title')}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>{t('add.photo')}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={picking || aiLoading}
          accessibilityLabel={t('add.choosePhotoA11y')}
          onPress={() => {
            void onPickPhoto();
          }}
          style={[styles.photoBox, { borderColor: theme.colors.outline }]}
          testID="add-garment-photo">
          {form.imageUri.length > 0 ? (
            <Image resizeMode="contain" source={{ uri: form.imageUri }} style={styles.image} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <PlusIcon size={28} color={theme.colors.onBgFaint} />
              <Text style={[styles.photoHint, { color: theme.colors.onBgFaint }]}>
                {t('add.chooseGallery')}
              </Text>
            </View>
          )}
        </Pressable>
        {photoError !== undefined && (
          <Text style={[styles.error, { color: theme.colors.danger }]}>{photoError}</Text>
        )}

        {form.imageUri.length > 0 && (
          <Button
            variant="secondary"
            label={aiLoading ? t('add.analyzing') : t('add.fillAi')}
            onPress={() => {
              if (settings && isVisionConfigured(settings)) setConfirmAi(true);
              else void onFillWithAi();
            }}
            disabled={aiLoading || picking}
            testID="add-garment-fill-ai"
          />
        )}
        {hasAiResult && <AiReport feature="photo" />}
        {aiError !== null && (
          <Text style={[styles.error, { color: theme.colors.danger }]}>{aiError}</Text>
        )}

        <TextInput
          label={t('common.name')}
          value={form.name}
          onChangeText={(name) => {
            setTouched((state) => ({ ...state, name: true }));
            setForm((f) => ({ ...f, name }));
          }}
          placeholder={t('add.namePlaceholder')}
          error={
            touched.name ? validation.issues.find((i) => i.field === 'name')?.message : undefined
          }
        />

        <Text style={styles.section}>{t('add.tags')}</Text>
        <View style={styles.tagRow}>
          <View style={styles.tagInput}>
            <TextInput
              label={t('add.addTag')}
              value={tagDraft}
              onChangeText={setTagDraft}
              onSubmitEditing={addTag}
              returnKeyLabel={t('common.add')}
              placeholder={t('add.tagsPlaceholder')}
            />
          </View>
          <Button
            variant="ghost"
            label={t('common.add')}
            onPress={addTag}
            testID="add-garment-add-tag"
          />
        </View>
        {form.tags.length > 0 && (
          <View style={styles.chipRow}>
            {form.tags.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                variant="filter"
                onPress={() => {
                  removeTag(tag);
                }}
                accessibilityLabel={t('add.removeTagA11y', { tag })}
              />
            ))}
          </View>
        )}

        <Text style={styles.section}>{t('common.category')}</Text>
        <View style={styles.chipRow}>
          {categoryOptions(t).map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              variant={form.category === option.value ? 'selected' : 'default'}
              onPress={() => {
                setForm((f) => ({ ...f, category: option.value }));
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
                toggleColor(option.value);
              }}
            />
          ))}
        </View>
        {touched.colors && validation.issues.find((i) => i.field === 'colors') !== undefined && (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            {t('validation.colors')}
          </Text>
        )}

        <Text style={styles.section}>{t('common.warmth')}</Text>
        <View style={styles.chipRow}>
          {warmthOptions(t).map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              variant={form.warmth === option.value ? 'selected' : 'default'}
              onPress={() => {
                setForm((f) => ({ ...f, warmth: option.value }));
              }}
            />
          ))}
        </View>

        <TextInput
          label={t('add.price')}
          type="numeric"
          value={price}
          onChangeText={setPrice}
          error={priceCents === undefined ? t('add.priceError') : undefined}
        />
        {similar.length > 0 && (
          <Text style={{ color: theme.colors.onBgMuted }}>
            {t('add.similar', {
              names: similar.slice(0, 3).join(', '),
              more: similar.length > 3 ? '…' : '',
            })}
          </Text>
        )}
        {!!saveError && <Text style={{ color: theme.colors.danger }}>{saveError}</Text>}
        <View style={styles.footer}>
          <Button
            label={saving ? t('common.saving') : t('add.save')}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave}
            testID="add-garment-save"
          />
        </View>
      </ScrollView>
      <AiConsent
        photo={true}
        endpoint={settings?.visionBaseUrl ?? ''}
        visible={confirmAi}
        onCancel={() => setConfirmAi(false)}
        onSend={() => {
          setConfirmAi(false);
          void onFillWithAi();
        }}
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
    section: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    photoBox: {
      width: '100%',
      aspectRatio: 1.6,
      borderRadius: theme.radius.md,
      borderWidth: StyleSheet.hairlineWidth,
      overflow: 'hidden',
      backgroundColor: theme.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photoPlaceholder: {
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    photoHint: {
      ...theme.typography.label,
    },
    image: { width: '100%', height: '100%' },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
    },
    tagRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: theme.spacing[2],
    },
    tagInput: { flex: 1 },
    error: {
      ...theme.typography.caption,
    },
    footer: { marginTop: theme.spacing[4], marginBottom: theme.spacing[5] },
  });
