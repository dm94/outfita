import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import { newId, validateOutfit, type Garment, type Outfit } from '../../domain';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Header, TextInput } from '../components';
import { CheckIcon, HeartIcon } from '../components/icons';
import { categoryLabel } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { useI18n } from '../i18n/useI18n';

export function OutfitEditorScreen({
  navigation,
  route,
}: RootStackScreenProps<'OutfitEditor'>): React.JSX.Element {
  const { theme } = useTheme();
  const { t } = useI18n();
  const styles = makeStyles(theme);

  const [garments, setGarments] = useState<readonly Garment[]>([]);
  const [editing, setEditing] = useState<Outfit | null>(null);
  const [name, setName] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [writeError, setWriteError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void repositories.garmentRepository.list().then((all) => {
      if (!cancelled) setGarments(all);
    });
    const outfitId = route.params?.outfitId;
    if (outfitId !== undefined) {
      void repositories.outfitRepository.getById(outfitId).then((o) => {
        if (cancelled || o === null) {
          if (o === null) {
            navigation.goBack();
          }
          return;
        }
        setEditing(o);
        setName(o.name);
        setFavorite(o.favorite);
        setSelectedIds([...o.garmentIds]);
      });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (id: string): void => {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  };

  const availableIds = selectedIds.filter((id) => garments.some((g) => g.id === id));
  const missing = selectedIds.length - availableIds.length;
  const isEditing = editing !== null;
  const candidate: Outfit = {
    ...editing,
    id: isEditing ? editing.id : newId(),
    name,
    garmentIds: availableIds,
    favorite,
    wearCount: isEditing ? editing.wearCount : 0,
    lastWornAt: isEditing ? editing.lastWornAt : null,
    createdAt: isEditing ? editing.createdAt : Date.now(),
  };
  const validation = validateOutfit(
    candidate,
    garments.map((g) => g.id),
  );
  const nameIssue = validation.issues.find((i) => i.field === 'name')?.message;
  const garmentsIssue = validation.issues.find((i) => i.field === 'garmentIds')?.message;
  const canSave = validation.valid && !saving && !deleting;

  const onSave = async (): Promise<void> => {
    if (!canSave) return;
    setWriteError('');
    setSaving(true);
    try {
      if (
        !validateOutfit(
          candidate,
          garments.map((g) => g.id),
        ).valid
      )
        return;
      await repositories.outfitRepository.save(candidate);
    } catch {
      setWriteError(t('outfit.error.save'));
      return;
    } finally {
      setSaving(false);
    }
    navigation.goBack();
  };

  const onDelete = async (): Promise<void> => {
    if (editing === null) return;
    setDeleting(true);
    try {
      await repositories.outfitRepository.remove(editing.id);
    } catch {
      setWriteError(t('outfit.error.delete'));
      return;
    } finally {
      setDeleting(false);
    }
    navigation.goBack();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <Header
        title={isEditing ? t('outfit.editTitle') : t('outfit.newTitle')}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <TextInput
          label={t('outfit.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('outfit.namePlaceholder')}
          error={nameIssue}
        />

        <Card
          variant="interactive"
          onPress={() => {
            setFavorite((f) => !f);
          }}
          accessibilityLabel={t('outfit.markFavorite')}>
          <View style={styles.favoriteRow}>
            <HeartIcon size={22} color={favorite ? theme.colors.accent : theme.colors.outline} />
            <Text style={[styles.favoriteText, { color: theme.colors.onBg }]}>
              {t('outfit.favorite')}
            </Text>
            <Text style={[styles.favoriteState, { color: theme.colors.onBgFaint }]}>
              {favorite ? t('common.yes') : t('common.no')}
            </Text>
          </View>
        </Card>

        <Text style={styles.section}>{t('outfit.items')}</Text>
        {missing > 0 && (
          <Text style={{ color: theme.colors.onBgMuted }}>{t('outfit.missingItems')}</Text>
        )}
        {garments.length === 0 ? (
          <Text style={[styles.hint, { color: theme.colors.onBgFaint }]}>
            {t('outfit.noItems')}
          </Text>
        ) : (
          <View style={styles.list}>
            {garments.map((g) => {
              const selected = selectedIds.includes(g.id);
              return (
                <Card
                  key={g.id}
                  variant="interactive"
                  accent={selected ? 'primary' : 'none'}
                  onPress={() => {
                    toggle(g.id);
                  }}
                  accessibilityLabel={
                    selected
                      ? t('outfit.removeA11y', { name: g.name })
                      : t('outfit.selectA11y', { name: g.name })
                  }
                  style={styles.pickCard}>
                  <View style={styles.pickRow}>
                    <Image source={{ uri: g.imageUri }} style={styles.thumb} />
                    <View style={styles.pickText}>
                      <Text style={[styles.pickName, { color: theme.colors.onBg }]}>{g.name}</Text>
                      <Text style={[styles.pickMeta, { color: theme.colors.onBgFaint }]}>
                        {categoryLabel(t, g.category)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.check,
                        {
                          borderColor: selected ? theme.colors.primary : theme.colors.outline,
                          backgroundColor: selected ? theme.colors.primary : 'transparent',
                        },
                      ]}>
                      {selected && <CheckIcon size={14} color={theme.colors.onPrimary} />}
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        )}
        {garmentsIssue !== undefined && name.length > 0 && (
          <Text style={[styles.hint, { color: theme.colors.danger }]}>{garmentsIssue}</Text>
        )}

        {!!writeError && <Text style={{ color: theme.colors.danger }}>{writeError}</Text>}
        <View style={styles.footer}>
          <Button
            label={
              saving ? t('common.saving') : isEditing ? t('common.saveChanges') : t('outfit.save')
            }
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave}
            testID="outfit-editor-save"
          />
          {isEditing && (
            <Button
              label={deleting ? t('outfit.deleting') : t('outfit.delete')}
              variant="destructive"
              disabled={saving || deleting}
              onPress={() => setConfirming(true)}
              testID="outfit-editor-delete"
            />
          )}
        </View>
      </ScrollView>
      <BottomSheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title={t('outfit.delete')}>
        <Text style={{ color: theme.colors.onBg }}>
          {t('outfit.deleteConfirm', { name: editing?.name ?? '' })}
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
    hint: {
      ...theme.typography.caption,
    },
    favoriteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    favoriteText: {
      ...theme.typography.body,
      flex: 1,
    },
    favoriteState: {
      ...theme.typography.label,
    },
    list: { gap: theme.spacing[2] },
    pickCard: { padding: theme.spacing[2] },
    pickRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    pickText: { flex: 1 },
    pickName: {
      ...theme.typography.bodyStrong,
    },
    pickMeta: {
      ...theme.typography.caption,
    },
    thumb: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.sm,
      backgroundColor: theme.colors.skeleton,
    },
    check: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: {
      marginTop: theme.spacing[4],
      gap: theme.spacing[2],
      marginBottom: theme.spacing[5],
    },
  });
