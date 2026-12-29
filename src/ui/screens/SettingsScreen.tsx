import AsyncStorage from '@react-native-async-storage/async-storage';
import { eraseLocalRows } from '../../data/repositories/perItemGarmentRepository';
import { keyForEndpoint, parseCoordinate, isTrustedTransport } from '../../domain/settingsForm';
import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import { DEFAULT_APP_SETTINGS, validateSettings, type AppSettings } from '../../domain';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Header, Stepper, TextInput, Toast } from '../components';
import { exportBackup, canPickBackup, pickBackup } from './exportBackup';
import { type Backup, parseBackup, type BackupGuards } from '../../domain/backup';
import { isGarmentArray, isOutfitArray } from '../../data/storage/serializer';
import type { RootStackScreenProps } from '../../app/navigation/types';

const BACKUP_GUARDS: BackupGuards = { isGarmentArray, isOutfitArray };

export function maskApiKey(apiKey: string): string {
  if (apiKey.length === 0) return '';
  return `····${apiKey.slice(-4)}`;
}

export function SettingsScreen({
  navigation,
}: RootStackScreenProps<'Settings'>): React.JSX.Element {
  const { theme } = useTheme();
  const styles = makeStyles(theme);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [coldMaxC, setColdMaxC] = useState(DEFAULT_APP_SETTINGS.coldMaxC);
  const [hotMinC, setHotMinC] = useState(DEFAULT_APP_SETTINGS.hotMinC);
  const [unusedDaysThreshold, setUnusedDaysThreshold] = useState(
    DEFAULT_APP_SETTINGS.unusedDaysThreshold,
  );
  const [latText, setLatText] = useState('');
  const [lonText, setLonText] = useState('');
  const [visionBaseUrl, setVisionBaseUrl] = useState(DEFAULT_APP_SETTINGS.visionBaseUrl);
  const [visionModel, setVisionModel] = useState(DEFAULT_APP_SETTINGS.visionModel);
  const [removeKey, setRemoveKey] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [confirmErase, setConfirmErase] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [pending, setPending] = useState<Backup | number | null>(null);
  const [versions, setVersions] = useState<readonly number[]>([]);

  useEffect(() => {
    let cancelled = false;
    repositories.backups
      .versions()
      .then((list) => {
        if (!cancelled) setVersions(list);
      })
      .catch((error) => {
        if (!cancelled) setToast((error as Error).message);
      });
    void repositories.settingsRepository.get().then((s) => {
      if (!cancelled) {
        setSettings(s);
        setLoaded(true);
        setColdMaxC(s.coldMaxC);
        setHotMinC(s.hotMinC);
        setUnusedDaysThreshold(s.unusedDaysThreshold ?? DEFAULT_APP_SETTINGS.unusedDaysThreshold);
        setLatText(s.latitude === null ? '' : String(s.latitude));
        setLonText(s.longitude === null ? '' : String(s.longitude));
        setVisionBaseUrl(s.visionBaseUrl);
        setVisionModel(s.visionModel);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const latitude = parseCoordinate(latText);
  const longitude = parseCoordinate(lonText);
  const apiKey = keyForEndpoint(settings, visionBaseUrl, apiKeyInput, removeKey);
  const clearingKey = !!settings.visionApiKey && !apiKey;

  const draft: AppSettings = {
    ...settings,
    coldMaxC,
    hotMinC,
    unusedDaysThreshold,
    latitude,
    longitude,
    visionBaseUrl: visionBaseUrl.trim(),
    visionModel: visionModel.trim(),
    visionApiKey: apiKey,
  };
  const validation = validateSettings(draft);
  const secureProvider = isTrustedTransport(visionBaseUrl);
  const issue = !secureProvider
    ? 'Use an HTTPS provider URL without credentials or query parameters.'
    : validation.issues[0]?.message;
  const canSave = loaded && secureProvider && validation.valid && !saving;
  const dirty =
    loaded &&
    (removeKey ||
      coldMaxC !== settings.coldMaxC ||
      hotMinC !== settings.hotMinC ||
      unusedDaysThreshold !== settings.unusedDaysThreshold ||
      latText !== (settings.latitude === null ? '' : String(settings.latitude)) ||
      lonText !== (settings.longitude === null ? '' : String(settings.longitude)) ||
      visionBaseUrl !== settings.visionBaseUrl ||
      visionModel !== settings.visionModel ||
      apiKeyInput.trim().length > 0);

  const erase = async () => {
    setConfirmErase(false);
    setSaving(true);
    try {
      await repositories.settingsRepository.save(DEFAULT_APP_SETTINGS);
      await eraseLocalRows(AsyncStorage);
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    } catch {
      setToast('Could not delete all local data. Try again.');
    } finally {
      setSaving(false);
    }
  };
  const onSave = async (): Promise<void> => {
    if (!canSave) return;
    setSaving(true);
    try {
      await repositories.settingsRepository.save(draft);
      setSettings(draft);
      setApiKeyInput('');
      setRemoveKey(false);
      setToast('Settings saved');
      setTimeout(() => setToast(null), 2200);
    } catch {
      setToast('Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  const onExport = async (): Promise<void> => {
    setBackingUp(true);
    try {
      const json = JSON.stringify(await repositories.backups.exportBackup());
      await exportBackup(json, `outfita-backup-${Date.now()}.json`);
    } catch (err) {
      setToast(`Export failed: ${(err as Error).message}`);
    } finally {
      setBackingUp(false);
    }
  };

  const onImport = (json: string): void => {
    const parsed = parseBackup(json, BACKUP_GUARDS);
    if (!parsed.ok) {
      setToast(`Could not import: ${parsed.error}`);
      return;
    }
    setPending(parsed.backup);
  };

  const openBackup = async () => {
    setImporting(true);
    try {
      const json = await pickBackup();
      if (json !== null) onImport(json);
    } catch (error) {
      setToast('Could not open backup: ' + (error as Error).message);
    } finally {
      setImporting(false);
    }
  };
  const recover = async (timestamp: number): Promise<void> => {
    setImporting(true);
    try {
      await repositories.backups.recover(timestamp);
      setVersions(await repositories.backups.versions());
      setToast('Version restored');
    } catch (error) {
      setToast((error as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const applyImport = async (backup: Backup): Promise<void> => {
    setImporting(true);
    try {
      const plan = await repositories.backups.restore(backup);
      setVersions(await repositories.backups.versions());
      setImportText('');
      const gCount = plan.garments.length;
      const oCount = plan.outfits.length;
      setToast(
        `Imported: ${gCount} item${gCount === 1 ? '' : 's'}, ${oCount} outfit${
          oCount === 1 ? '' : 's'
        }`,
      );
    } catch (err) {
      setToast(`Import failed: ${(err as Error).message}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <View style={styles.root}>
      <Header
        title="Settings"
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.intro}>
          Set your temperature preferences, add a location for weather updates, and configure photo
          recognition.
        </Text>

        <Button
          label="Privacy policy"
          variant="secondary"
          testID="settings-privacy"
          onPress={() => navigation.navigate('Privacy')}
        />
        <Text style={styles.groupTitle}>Temperature</Text>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>Cold below (°C)</Text>
          <Stepper
            value={coldMaxC}
            onChange={setColdMaxC}
            min={-40}
            max={44}
            step={1}
            unit="°C"
            label="Cold threshold"
          />
        </Card>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>Hot above (°C)</Text>
          <Stepper
            value={hotMinC}
            onChange={setHotMinC}
            min={-39}
            max={45}
            step={1}
            unit="°C"
            label="Heat threshold"
          />
        </Card>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>Flag items unworn for (days)</Text>
          <Stepper
            value={unusedDaysThreshold}
            onChange={setUnusedDaysThreshold}
            min={1}
            max={365}
            step={5}
            unit="days"
            label="Unworn item threshold"
            testID="settings-unused-days"
          />
        </Card>

        <Text style={styles.groupTitle}>Statistics</Text>
        <Text style={styles.groupHint}>
          See what you wear most and least, what you have not worn lately, and your favorite
          outfits.
        </Text>
        <Card style={styles.rowCard}>
          <Button
            variant="secondary"
            label="View wear statistics"
            onPress={() => {
              navigation.navigate('Stats');
            }}
            testID="settings-open-stats"
          />
        </Card>

        <Text style={styles.groupTitle}>Weather</Text>
        <Text style={styles.groupHint}>
          Saving coordinates sends them to Open-Meteo for current weather and forecasts when you
          open the wardrobe or calendar. Use a nearby city for more privacy. Clear both fields and
          save to stop updates and use the default temperature.
        </Text>
        <Card style={styles.rowCard}>
          <TextInput
            label="Latitude (−90 to 90)"
            value={latText}
            onChangeText={setLatText}
            placeholder="41.39"
            error={Number.isNaN(latitude) ? 'Invalid latitude' : undefined}
            testID="settings-latitude"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label="Longitude (−180 to 180)"
            value={lonText}
            onChangeText={setLonText}
            placeholder="2.17"
            error={Number.isNaN(longitude) ? 'Invalid longitude' : undefined}
            testID="settings-longitude"
          />
        </Card>

        <Text style={styles.groupTitle}>AI photo recognition</Text>
        <Text style={styles.groupHint}>
          Use a trusted HTTPS provider. Confirm each photo or outfit request before sending.{' '}
          {Platform.OS === 'android'
            ? 'Your API key is encrypted using Android Keystore.'
            : 'Your API key is kept in memory until you reload or close this page.'}
        </Text>
        <Card style={styles.rowCard}>
          <TextInput
            label="Base URL (without /chat/completions)"
            value={visionBaseUrl}
            onChangeText={setVisionBaseUrl}
            placeholder="https://api.openai.com/v1"
            testID="settings-vision-base-url"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label="Vision model"
            value={visionModel}
            onChangeText={setVisionModel}
            placeholder="gpt-4o-mini"
            testID="settings-vision-model"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label="API key"
            value={apiKeyInput}
            onChangeText={(text) => {
              setRemoveKey(false);
              setApiKeyInput(text);
            }}
            placeholder={
              !clearingKey && settings.visionApiKey.length > 0
                ? `Saved: ${maskApiKey(settings.visionApiKey)}`
                : 'sk-…'
            }
            secure={true}
            testID="settings-vision-api-key"
          />
          {!!settings.visionApiKey && (
            <Button
              variant="ghost"
              label={removeKey ? 'Keep saved key' : 'Remove saved key'}
              onPress={() => {
                setApiKeyInput('');
                setRemoveKey(!removeKey);
              }}
            />
          )}
          {clearingKey && (
            <Text style={styles.groupHint}>
              Saving will remove the old key. Enter a new one to use AI with this URL.
            </Text>
          )}
        </Card>

        {issue !== undefined && <Text style={styles.error}>{issue}</Text>}

        <Text style={styles.groupTitle}>Data</Text>
        <Text style={styles.groupHint}>
          Export items and outfits to a JSON file. Importing a backup replaces your current
          wardrobe.
        </Text>
        <Button
          label={backingUp ? 'Exporting…' : 'Export data'}
          variant="secondary"
          onPress={() => {
            void onExport();
          }}
          disabled={backingUp}
          testID="settings-export"
        />
        {canPickBackup && (
          <Button
            label="Import JSON file"
            variant="secondary"
            disabled={backingUp || importing}
            onPress={() => {
              void openBackup();
            }}
          />
        )}
        <Card style={styles.rowCard}>
          <TextInput
            label="Paste backup JSON"
            value={importText}
            onChangeText={setImportText}
            placeholder='{"schema":"outfita.backup.v2", …}'
            testID="settings-import-input"
          />
          <Button
            label={importing ? 'Importing…' : 'Import'}
            onPress={() => onImport(importText)}
            disabled={importing || importText.trim().length === 0}
            testID="settings-import"
          />
        </Card>

        <Text style={styles.groupTitle}>Local versions</Text>
        <Text style={styles.groupHint}>
          Up to three snapshots are kept on this device. Outfita saves one before the first change
          of the day and before deleting or replacing data. Export a backup before uninstalling.
        </Text>
        {!versions.length && <Text style={styles.groupHint}>No snapshots yet.</Text>}
        {versions.map((timestamp) => (
          <Button
            key={timestamp}
            label={'Restore ' + new Date(timestamp).toLocaleString('en-GB')}
            variant="secondary"
            disabled={importing || backingUp}
            onPress={() => setPending(timestamp)}
          />
        ))}

        <View style={styles.footer}>
          <Button
            label={saving ? 'Saving…' : 'Save settings'}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave || !dirty}
            testID="settings-save"
          />
        </View>
        <Button
          label="Delete local data"
          variant="destructive"
          testID="settings-delete"
          disabled={saving || importing || backingUp}
          onPress={() => setConfirmErase(true)}
        />
      </ScrollView>
      <BottomSheet
        title="Delete all local data?"
        visible={confirmErase}
        onClose={() => setConfirmErase(false)}>
        <Text style={styles.groupHint}>
          This permanently deletes your wardrobe, photos stored in Outfita, outfits, history,
          snapshots and settings on this device. Original photos, exported files and provider
          records are unaffected. Export a backup first if you need it.
        </Text>
        <Button
          label="Delete permanently"
          variant="destructive"
          onPress={() => {
            void erase();
          }}
          testID="settings-confirm-delete"
        />
        <Button label="Cancel" variant="secondary" onPress={() => setConfirmErase(false)} />
      </BottomSheet>
      <BottomSheet
        title={typeof pending === 'number' ? 'Restore version' : 'Import backup'}
        visible={pending !== null}
        onClose={() => setPending(null)}>
        <Text style={styles.groupHint}>
          {pending && typeof pending !== 'number'
            ? 'This backup contains ' +
              pending.garments.length +
              ' items and ' +
              pending.outfits.length +
              ' outfits. '
            : null}
          This will replace your current items and outfits. Continue?
        </Text>
        <Button
          label="Replace"
          onPress={() => {
            setPending(null);
            if (typeof pending === 'number') return recover(pending);
            if (pending) return applyImport(pending);
          }}
        />
        <Button variant="secondary" label="Cancel" onPress={() => setPending(null)} />
      </BottomSheet>
      <Toast
        visible={toast !== null}
        message={toast ?? ''}
        variant="info"
        onDismiss={() => setToast(null)}
      />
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
    intro: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    groupTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginTop: theme.spacing[2],
    },
    groupHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgFaint,
    },
    rowCard: {
      gap: theme.spacing[2],
    },
    label: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    error: {
      ...theme.typography.caption,
      color: theme.colors.danger,
    },
    footer: {
      marginTop: theme.spacing[4],
      marginBottom: theme.spacing[5],
    },
  });
