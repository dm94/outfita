import AsyncStorage from '@react-native-async-storage/async-storage';
import { eraseLocalRows } from '../../data/repositories/perItemGarmentRepository';
import { keyForEndpoint, parseCoordinate, isTrustedTransport } from '../../domain/settingsForm';
import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { repositories } from '../../data/repositories/repositoryFactory';
import { DEFAULT_APP_SETTINGS, validateSettings, type AppSettings } from '../../domain';
import { useTheme } from '../theme/useTheme';
import type { Theme } from '../theme/tokens';
import { BottomSheet, Button, Card, Chip, Header, Stepper, TextInput, Toast } from '../components';
import { exportBackup, canPickBackup, pickBackup } from './exportBackup';
import { type Backup, parseBackup, type BackupGuards } from '../../domain/backup';
import { isGarmentArray, isOutfitArray } from '../../data/storage/serializer';
import type { RootStackScreenProps } from '../../app/navigation/types';
import { getDeviceLocation } from '../../services/deviceLocation';
import { LANGUAGES } from '../../i18n';
import { useI18n } from '../i18n/useI18n';

const BACKUP_GUARDS: BackupGuards = { isGarmentArray, isOutfitArray };

export function maskApiKey(apiKey: string): string {
  if (apiKey.length === 0) return '';
  return `····${apiKey.slice(-4)}`;
}

function formatCoordinate(value: number): string {
  return String(Number(value.toFixed(2)));
}

export function backupFileName(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `outfita-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

export function SettingsScreen({
  navigation,
}: RootStackScreenProps<'Settings'>): React.JSX.Element {
  const { theme, preferences, setThemeMode } = useTheme();
  const { t, language, setLanguage, locale } = useI18n();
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
  const [locating, setLocating] = useState(false);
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
  const issue = !secureProvider ? t('validation.secureProvider') : validation.issues[0]?.message;
  const canSave = loaded && secureProvider && validation.valid && !saving && !locating;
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

  const onUseDeviceLocation = async (): Promise<void> => {
    setLocating(true);
    try {
      const result = await getDeviceLocation();
      if (!result.ok) {
        setToast(
          t(
            result.reason === 'denied'
              ? 'settings.locationDenied'
              : result.reason === 'unsupported'
              ? 'settings.locationUnsupported'
              : 'settings.locationUnavailable',
          ),
        );
        return;
      }
      setLatText(formatCoordinate(result.latitude));
      setLonText(formatCoordinate(result.longitude));
    } catch {
      setToast(t('settings.locationUnavailable'));
    } finally {
      setLocating(false);
    }
  };

  const erase = async () => {
    setConfirmErase(false);
    setSaving(true);
    try {
      await repositories.settingsRepository.save(DEFAULT_APP_SETTINGS);
      await eraseLocalRows(AsyncStorage);
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    } catch {
      setToast(t('settings.error.deleteAll'));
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
      setToast(t('settings.saved'));
      setTimeout(() => setToast(null), 2200);
    } catch {
      setToast(t('settings.error.save'));
    } finally {
      setSaving(false);
    }
  };

  const onExport = async (): Promise<void> => {
    setBackingUp(true);
    try {
      const json = JSON.stringify(await repositories.backups.exportBackup());
      await exportBackup(json, backupFileName(new Date()));
    } catch (err) {
      setToast(t('settings.error.export', { message: (err as Error).message }));
    } finally {
      setBackingUp(false);
    }
  };

  const onImport = (json: string): void => {
    const parsed = parseBackup(json, BACKUP_GUARDS);
    if (!parsed.ok) {
      setToast(t('settings.error.import', { error: parsed.error }));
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
      setToast(t('settings.error.openBackup', { message: (error as Error).message }));
    } finally {
      setImporting(false);
    }
  };
  const recover = async (timestamp: number): Promise<void> => {
    setImporting(true);
    try {
      await repositories.backups.recover(timestamp);
      setVersions(await repositories.backups.versions());
      setToast(t('settings.versionRestored'));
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
      setToast(
        t('settings.imported', {
          garments: t('common.items', { count: plan.garments.length }),
          outfits: t('common.outfits', { count: plan.outfits.length }),
        }),
      );
    } catch (err) {
      setToast(t('settings.error.importFailed', { message: (err as Error).message }));
    } finally {
      setImporting(false);
    }
  };

  return (
    <View style={styles.root}>
      <Header
        title={t('common.settings')}
        showBack={true}
        onBack={() => {
          navigation.goBack();
        }}
      />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.intro}>{t('settings.intro')}</Text>

        <Text style={styles.groupTitle}>{t('settings.section.language')}</Text>
        <Text style={styles.groupHint}>{t('settings.languageHint')}</Text>
        <View style={styles.chipRow}>
          {LANGUAGES.map((lang) => (
            <Chip
              key={lang}
              label={t(lang === 'es' ? 'language.es' : 'language.en')}
              variant={language === lang ? 'selected' : 'default'}
              onPress={() => setLanguage(lang)}
              testID={`settings-language-${lang}`}
            />
          ))}
        </View>

        <Text style={styles.groupTitle}>{t('settings.section.appearance')}</Text>
        <Text style={styles.groupHint}>{t('settings.appearanceHint')}</Text>
        <View style={styles.chipRow}>
          {(['system', 'light', 'dark'] as const).map((mode) => (
            <Chip
              key={mode}
              label={t(
                mode === 'system'
                  ? 'settings.appearance.system'
                  : mode === 'light'
                  ? 'settings.appearance.light'
                  : 'settings.appearance.dark',
              )}
              variant={preferences.themeMode === mode ? 'selected' : 'default'}
              onPress={() => setThemeMode(mode)}
              testID={`settings-theme-${mode}`}
            />
          ))}
        </View>
        <Text style={styles.groupTitle}>{t('settings.section.temperature')}</Text>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>{t('settings.coldBelow')}</Text>
          <Stepper
            value={coldMaxC}
            onChange={setColdMaxC}
            min={-40}
            max={44}
            step={1}
            unit="°C"
            label={t('settings.coldThreshold')}
          />
        </Card>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>{t('settings.hotAbove')}</Text>
          <Stepper
            value={hotMinC}
            onChange={setHotMinC}
            min={-39}
            max={45}
            step={1}
            unit="°C"
            label={t('settings.heatThreshold')}
          />
        </Card>
        <Card style={styles.rowCard}>
          <Text style={styles.label}>{t('settings.unusedDays')}</Text>
          <Stepper
            value={unusedDaysThreshold}
            onChange={setUnusedDaysThreshold}
            min={1}
            max={365}
            step={5}
            unit={t('settings.daysUnit')}
            label={t('settings.unusedThreshold')}
            testID="settings-unused-days"
          />
        </Card>

        <Text style={styles.groupTitle}>{t('settings.section.statistics')}</Text>
        <Text style={styles.groupHint}>{t('settings.statisticsHint')}</Text>
        <Card style={styles.rowCard}>
          <Button
            variant="secondary"
            label={t('settings.viewStats')}
            onPress={() => {
              navigation.navigate('Stats');
            }}
            testID="settings-open-stats"
          />
        </Card>

        <Text style={styles.groupTitle}>{t('settings.section.weather')}</Text>
        <Text style={styles.groupHint}>{t('settings.weatherHint')}</Text>
        <Button
          label={locating ? t('settings.locating') : t('settings.useDeviceLocation')}
          variant="secondary"
          disabled={!loaded || locating || saving || importing}
          onPress={() => {
            void onUseDeviceLocation();
          }}
          testID="settings-device-location"
        />
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.latitude')}
            value={latText}
            disabled={locating}
            onChangeText={setLatText}
            placeholder="41.39"
            error={Number.isNaN(latitude) ? t('settings.invalidLatitude') : undefined}
            testID="settings-latitude"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.longitude')}
            value={lonText}
            disabled={locating}
            onChangeText={setLonText}
            placeholder="2.17"
            error={Number.isNaN(longitude) ? t('settings.invalidLongitude') : undefined}
            testID="settings-longitude"
          />
        </Card>

        <Text style={styles.groupTitle}>{t('settings.section.ai')}</Text>
        <Text style={styles.groupHint}>
          {t('settings.aiHint')}{' '}
          {Platform.OS === 'android' ? t('settings.aiKeyAndroid') : t('settings.aiKeyWeb')}
        </Text>
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.baseUrl')}
            value={visionBaseUrl}
            onChangeText={setVisionBaseUrl}
            placeholder="https://api.openai.com/v1"
            testID="settings-vision-base-url"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.visionModel')}
            value={visionModel}
            onChangeText={setVisionModel}
            placeholder="gpt-4o-mini"
            testID="settings-vision-model"
          />
        </Card>
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.apiKey')}
            value={apiKeyInput}
            onChangeText={(text) => {
              setRemoveKey(false);
              setApiKeyInput(text);
            }}
            placeholder={
              !clearingKey && settings.visionApiKey.length > 0
                ? t('settings.savedKey', { masked: maskApiKey(settings.visionApiKey) })
                : 'sk-…'
            }
            secure={true}
            testID="settings-vision-api-key"
          />
          {!!settings.visionApiKey && (
            <Button
              variant="ghost"
              label={removeKey ? t('settings.keepKey') : t('settings.removeKey')}
              onPress={() => {
                setApiKeyInput('');
                setRemoveKey(!removeKey);
              }}
            />
          )}
          {clearingKey && <Text style={styles.groupHint}>{t('settings.clearingKeyHint')}</Text>}
        </Card>

        {issue !== undefined && <Text style={styles.error}>{issue}</Text>}

        <Text style={styles.groupTitle}>{t('settings.section.data')}</Text>
        <Text style={styles.groupHint}>{t('settings.dataHint')}</Text>
        <Button
          label={backingUp ? t('settings.exporting') : t('settings.export')}
          variant="secondary"
          onPress={() => {
            void onExport();
          }}
          disabled={backingUp}
          testID="settings-export"
        />
        {canPickBackup && (
          <Button
            label={t('settings.importFile')}
            variant="secondary"
            disabled={backingUp || importing || locating}
            onPress={() => {
              void openBackup();
            }}
          />
        )}
        <Card style={styles.rowCard}>
          <TextInput
            label={t('settings.pasteJson')}
            value={importText}
            onChangeText={setImportText}
            placeholder='{"schema":"outfita.backup.v2", …}'
            testID="settings-import-input"
          />
          <Button
            label={importing ? t('settings.importing') : t('settings.import')}
            onPress={() => onImport(importText)}
            disabled={locating || importing || importText.trim().length === 0}
            testID="settings-import"
          />
        </Card>

        <Text style={styles.groupTitle}>{t('settings.section.versions')}</Text>
        <Text style={styles.groupHint}>{t('settings.versionsHint')}</Text>
        {!versions.length && <Text style={styles.groupHint}>{t('settings.noSnapshots')}</Text>}
        {versions.map((timestamp) => (
          <Button
            key={timestamp}
            label={t('settings.restore', { date: new Date(timestamp).toLocaleString(locale) })}
            variant="secondary"
            disabled={importing || backingUp}
            onPress={() => setPending(timestamp)}
          />
        ))}

        <Button
          label={t('settings.privacy')}
          variant="secondary"
          testID="settings-privacy"
          onPress={() => navigation.navigate('Privacy')}
        />
        <View style={styles.footer}>
          <Button
            label={saving ? t('common.saving') : t('settings.save')}
            onPress={() => {
              void onSave();
            }}
            disabled={!canSave || !dirty}
            testID="settings-save"
          />
        </View>
        <Button
          label={t('settings.deleteLocal')}
          variant="destructive"
          testID="settings-delete"
          disabled={locating || saving || importing || backingUp}
          onPress={() => setConfirmErase(true)}
        />
      </ScrollView>
      <BottomSheet
        title={t('settings.deleteTitle')}
        visible={confirmErase}
        onClose={() => setConfirmErase(false)}>
        <Text style={styles.groupHint}>{t('settings.deleteBody')}</Text>
        <Button
          label={t('settings.deletePermanent')}
          variant="destructive"
          onPress={() => {
            void erase();
          }}
          testID="settings-confirm-delete"
        />
        <Button
          label={t('common.cancel')}
          variant="secondary"
          onPress={() => setConfirmErase(false)}
        />
      </BottomSheet>
      <BottomSheet
        title={
          typeof pending === 'number' ? t('settings.restoreVersion') : t('settings.importTitle')
        }
        visible={pending !== null}
        onClose={() => setPending(null)}>
        <Text style={styles.groupHint}>
          {typeof pending === 'number'
            ? t('settings.restoreConfirm')
            : pending
            ? t('settings.importSummary', {
                garments: t('common.items', { count: pending.garments.length }),
                outfits: t('common.outfits', { count: pending.outfits.length }),
              }) +
              ' ' +
              t('settings.replaceConfirm')
            : t('settings.replaceConfirm')}
        </Text>
        <Button
          label={typeof pending === 'number' ? t('settings.restoreAction') : t('settings.replace')}
          onPress={() => {
            setPending(null);
            if (typeof pending === 'number') return recover(pending);
            if (pending) return applyImport(pending);
          }}
        />
        <Button variant="secondary" label={t('common.cancel')} onPress={() => setPending(null)} />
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
      paddingBottom: theme.spacing[6],
      gap: theme.spacing[3],
    },
    intro: {
      ...theme.typography.body,
      color: theme.colors.onBgMuted,
    },
    groupTitle: {
      ...theme.typography.h3,
      color: theme.colors.onBg,
      marginTop: theme.spacing[4],
    },
    groupHint: {
      ...theme.typography.caption,
      color: theme.colors.onBgMuted,
    },
    rowCard: {
      gap: theme.spacing[2],
    },
    label: {
      ...theme.typography.bodyStrong,
      color: theme.colors.onBg,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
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
