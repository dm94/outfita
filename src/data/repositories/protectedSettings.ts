import { visionEndpoint } from '../../domain/settingsForm';
import { DEFAULT_APP_SETTINGS, type AppSettings } from '../../domain/types';
import { mergeSettingsWithDefaults, validateSettings } from '../../domain/validation';
import { KEY_SETTINGS } from '../storage/keys';
import { decode, encode, isAppSettings } from '../storage/serializer';
import type { AsyncStorageInterface } from './AsyncStorageRepository';
import type { SettingsRepository } from './types';

export interface ApiKeyCipher {
  encrypt(value: string, endpoint: string): Promise<string>;
  decrypt(value: string, endpoint: string): Promise<string>;
}

export function createProtectedSettings(
  store: AsyncStorageInterface,
  cipher: ApiKeyCipher | null,
): SettingsRepository {
  let pageKey: { endpoint: string; value: string } | null = null;

  // A slow first-read migration must never overwrite a later save or removal.
  let pending = Promise.resolve();
  function run<T>(operation: () => Promise<T>): Promise<T> {
    const result = pending.then(operation);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function save(settings: AppSettings): Promise<void> {
    const { visionApiKey, ...preferences } = settings;
    const endpoint = visionEndpoint(settings.visionBaseUrl);
    const encryptedVisionKey =
      cipher && visionApiKey ? await cipher.encrypt(visionApiKey, endpoint) : undefined;
    // The endpoint and ciphertext commit together, including when the key is removed.
    await store.setItem(KEY_SETTINGS, encode({ ...preferences, encryptedVisionKey }));
    pageKey = !cipher && visionApiKey ? { endpoint, value: visionApiKey } : null;
  }

  async function get(): Promise<AppSettings> {
    const raw = await store.getItem(KEY_SETTINGS);
    const result = decode(raw, isAppSettings);
    if (!result.ok) {
      pageKey = null;
      return DEFAULT_APP_SETTINGS;
    }

    const { encryptedVisionKey, ...preferences } = result.value as AppSettings & {
      encryptedVisionKey?: unknown;
    };
    const settings = mergeSettingsWithDefaults(preferences);
    const endpoint = visionEndpoint(settings.visionBaseUrl);
    let visionApiKey = '';
    try {
      if (typeof encryptedVisionKey === 'string' && cipher) {
        visionApiKey = await cipher.decrypt(encryptedVisionKey, endpoint);
      } else if (settings.visionApiKey) {
        await save(settings);
        visionApiKey = settings.visionApiKey;
      } else if (!cipher && pageKey?.endpoint === endpoint) {
        visionApiKey = pageKey.value;
      }
    } catch {
      // Keep other settings usable and retry a failed migration on the next read.
      visionApiKey = '';
    }
    return validateSettings(settings).valid ? { ...settings, visionApiKey } : DEFAULT_APP_SETTINGS;
  }

  return { get: () => run(get), save: (next) => run(() => save(next)) };
}
