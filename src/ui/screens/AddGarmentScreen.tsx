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
import { CATEGORY_OPTIONS, COLOR_LABEL, COLOR_OPTIONS, WARMTH_OPTIONS } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';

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
      .catch(() => setSaveError('Could not check for similar items.'));
    void repositories.settingsRepository.get().then((s) => {
      if (!cancelled) setSettings(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
    setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));
  };

  const onPickPhoto = async (): Promise<void> => {
    if (picking) return;
    setPicking(true);
    setPickError('');
    setSaveError('');
    try {
      const image = await pickImage();
      if (image !== null) {
        setForm((f) => ({ ...f, imageUri: pickedImageToDataUri(image) }));
      }
    } catch {
      setPickError('Could not process the photo. Try another image.');
    } finally {
      setPicking(false);
    }
  };

  const onFillWithAi = async (): Promise<void> => {
    if (form.imageUri.length === 0 || aiLoading) {
      return;
    }
    if (settings === null || !isVisionConfigured(settings)) {
      setAiError('Add your API key in Settings to use photo recognition.');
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
      setAiError(err instanceof Error ? err.message : 'Could not fill in item details.');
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
      setSaveError('Could not save this item. Check available storage.');
      return;
    } finally {
      setSaving(false);
    }
    navigation.goBack();
  };

  const photoError = pickError || validation.issues.find((i) => i.field === 'imageUri')?.message;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <Header
        title="Add item"
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Photo</Text>
        <Pressable
          accessibilityRole="button"
          disabled={picking || aiLoading}
          accessibilityLabel="Choose an item photo"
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
                Choose from gallery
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
            label={aiLoading ? 'Analyzing photo…' : 'Fill in with AI'}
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
          label="Name"
          value={form.name}
          onChangeText={(name) => {
            setForm((f) => ({ ...f, name }));
          }}
          placeholder="Oversized white T-shirt"
          error={validation.issues.find((i) => i.field === 'name')?.message}
        />

        <Text style={styles.section}>Style tags</Text>
        <View style={styles.tagRow}>
          <View style={styles.tagInput}>
            <TextInput
              label="Add tag"
              value={tagDraft}
              onChangeText={setTagDraft}
              onSubmitEditing={addTag}
              returnKeyLabel="Add"
              placeholder="casual, work…"
            />
          </View>
          <Button variant="ghost" label="Add" onPress={addTag} testID="add-garment-add-tag" />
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
                accessibilityLabel={`Remove tag ${tag}`}
              />
            ))}
          </View>
        )}

        <Text style={styles.section}>Category</Text>
        <View style={styles.chipRow}>
          {CATEGORY_OPTIONS.map((option) => (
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

        <Text style={styles.section}>Colors</Text>
        <View style={styles.chipRow}>
          {COLOR_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={COLOR_LABEL[option.value]}
              variant={form.colors.includes(option.value) ? 'selected' : 'default'}
              onPress={() => {
                toggleColor(option.value);
              }}
            />
          ))}
        </View>
        {validation.issues.find((i) => i.field === 'colors') !== undefined && (
          <Text style={[styles.error, { color: theme.colors.danger }]}>
            Choose at least one color
          </Text>
        )}

        <Text style={styles.section}>Warmth</Text>
        <View style={styles.chipRow}>
          {WARMTH_OPTIONS.map((option) => (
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
          label="Purchase price (€) · optional"
          type="numeric"
          value={price}
          onChangeText={setPrice}
          error={
            priceCents === undefined ? 'Enter a price with up to two decimal places' : undefined
          }
        />
        {similar.length > 0 && (
          <Text style={{ color: theme.colors.onBgMuted }}>
            Same category and a matching color · {similar.slice(0, 3).join(', ')}
            {similar.length > 3 ? '…' : ''}
          </Text>
        )}
        {!!saveError && <Text style={{ color: theme.colors.danger }}>{saveError}</Text>}
        <View style={styles.footer}>
          <Button
            label={saving ? 'Saving…' : 'Save item'}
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
