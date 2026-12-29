import React, { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import { newId, validateOutfit, type Garment, type Outfit } from '../../domain';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Header, TextInput } from '../components';
import { HeartIcon } from '../components/icons';
import { CATEGORY_LABEL } from './labels';
import type { RootStackScreenProps } from '../../app/navigation/types';

export function OutfitEditorScreen({
  navigation,
  route,
}: RootStackScreenProps<'OutfitEditor'>): React.JSX.Element {
  const { theme } = useTheme();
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
      setWriteError('Could not save the outfit.');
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
      setWriteError('Could not delete the outfit.');
      return;
    } finally {
      setDeleting(false);
    }
    navigation.goBack();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      <Header
        title={isEditing ? 'Edit outfit' : 'New outfit'}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <TextInput
          label="Outfit name"
          value={name}
          onChangeText={setName}
          placeholder="Office outfit"
          error={nameIssue}
        />

        <Card
          variant="interactive"
          onPress={() => {
            setFavorite((f) => !f);
          }}
          accessibilityLabel="Mark as favorite">
          <View style={styles.favoriteRow}>
            <HeartIcon size={22} color={favorite ? theme.colors.accent : theme.colors.outline} />
            <Text style={[styles.favoriteText, { color: theme.colors.onBg }]}>Favorite outfit</Text>
            <Text style={[styles.favoriteState, { color: theme.colors.onBgFaint }]}>
              {favorite ? 'Yes' : 'No'}
            </Text>
          </View>
        </Card>

        <Text style={styles.section}>Items</Text>
        {missing > 0 && (
          <Text style={{ color: theme.colors.onBgMuted }}>
            Some items have been deleted. Saving will keep only the items selected below.
          </Text>
        )}
        {garments.length === 0 ? (
          <Text style={[styles.hint, { color: theme.colors.onBgFaint }]}>
            Add items to your wardrobe first.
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
                  accessibilityLabel={`${selected ? 'Remove' : 'Select'} ${g.name}`}
                  style={styles.pickCard}>
                  <View style={styles.pickRow}>
                    <Image source={{ uri: g.imageUri }} style={styles.thumb} />
                    <View style={styles.pickText}>
                      <Text style={[styles.pickName, { color: theme.colors.onBg }]}>{g.name}</Text>
                      <Text style={[styles.pickMeta, { color: theme.colors.onBgFaint }]}>
                        {CATEGORY_LABEL[g.category]}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.check,
                        {
                          borderColor: selected ? theme.colors.primary : theme.colors.outline,
                          backgroundColor: selected ? theme.colors.primary : 'transparent',
                        },
                      ]}
                    />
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
            label={saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save outfit'}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave}
            testID="outfit-editor-save"
          />
          {isEditing && (
            <Button
              label={deleting ? 'Deleting…' : 'Delete outfit'}
              variant="destructive"
              disabled={saving || deleting}
              onPress={() => setConfirming(true)}
              testID="outfit-editor-delete"
            />
          )}
        </View>
      </ScrollView>
      <BottomSheet visible={confirming} onClose={() => setConfirming(false)} title="Delete outfit">
        <Text style={{ color: theme.colors.onBg }}>
          Remove “{editing?.name}” from your wardrobe?
        </Text>
        <Button
          label="Delete"
          variant="destructive"
          onPress={() => {
            setConfirming(false);
            void onDelete();
          }}
        />
        <Button label="Cancel" variant="ghost" onPress={() => setConfirming(false)} />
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
    },
    footer: {
      marginTop: theme.spacing[4],
      gap: theme.spacing[2],
      marginBottom: theme.spacing[5],
    },
  });
