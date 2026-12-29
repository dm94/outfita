import { createProtectedSettings } from '../../src/data/repositories/protectedSettings';
import { KEY_SETTINGS } from '../../src/data/storage/keys';
import { DEFAULT_APP_SETTINGS } from '../../src/domain/types';
import { createMockAsyncStorage } from './mockAsyncStorage';

const settings = {
  ...DEFAULT_APP_SETTINGS,
  visionBaseUrl: 'https://provider.example/v1/',
  visionApiKey: 'example-secret',
  coldMaxC: 4,
};

function mockCipher() {
  return {
    encrypt: jest.fn(async (_value: string, _endpoint: string) => 'sealed'),
    decrypt: jest.fn(async (value: string, endpoint: string) => {
      if (value !== 'sealed' || endpoint !== 'https://provider.example/v1') throw Error('Invalid');
      return settings.visionApiKey;
    }),
  };
}

describe('protected settings', () => {
  it('migrates a legacy key once and removes the ciphertext when cleared', async () => {
    const store = createMockAsyncStorage();
    const cipher = mockCipher();
    const repo = createProtectedSettings(store, cipher);
    store.store.set(KEY_SETTINGS, JSON.stringify(settings));

    expect(await Promise.all([repo.get(), repo.get()])).toEqual([settings, settings]);
    expect(cipher.encrypt).toHaveBeenCalledTimes(1);
    expect(cipher.encrypt).toHaveBeenCalledWith(
      settings.visionApiKey,
      'https://provider.example/v1',
    );
    expect(store.store.get(KEY_SETTINGS)).not.toContain(settings.visionApiKey);
    expect(store.store.get(KEY_SETTINGS)).toContain('sealed');
    expect(await createProtectedSettings(store, cipher).get()).toEqual(settings);

    await repo.save({ ...settings, visionApiKey: '' });
    expect(store.store.get(KEY_SETTINGS)).not.toContain('sealed');
    expect((await repo.get()).visionApiKey).toBe('');
  });

  it('does not expose the key when the endpoint changes outside the app', async () => {
    const store = createMockAsyncStorage();
    const repo = createProtectedSettings(store, mockCipher());
    await repo.save(settings);
    const raw = store.store.get(KEY_SETTINGS)!;
    store.store.set(KEY_SETTINGS, raw.replace('provider.example', 'other.example'));
    expect(await repo.get()).toMatchObject({ visionApiKey: '', coldMaxC: 4 });
  });

  it('never writes plain text when the native module is unavailable', async () => {
    const store = createMockAsyncStorage();
    const cipher = mockCipher();
    cipher.encrypt.mockRejectedValueOnce(Error('Unavailable'));
    const repo = createProtectedSettings(store, cipher);
    await expect(repo.save(settings)).rejects.toThrow('Unavailable');
    expect(store.setItem).not.toHaveBeenCalled();
    await repo.save(settings);
    expect(await repo.get()).toEqual(settings);
  });

  it('disables AI after a failed migration and retries without losing settings', async () => {
    const store = createMockAsyncStorage();
    store.store.set(KEY_SETTINGS, JSON.stringify(settings));
    const repo = createProtectedSettings(store, mockCipher());
    jest.mocked(store.setItem).mockRejectedValueOnce(Error('Storage unavailable'));
    expect(await repo.get()).toEqual({ ...settings, visionApiKey: '' });
    expect(await repo.get()).toEqual(settings);
    expect(store.store.get(KEY_SETTINGS)).not.toContain(settings.visionApiKey);
  });

  it('keeps web credentials only in the current page and clears old persisted credentials', async () => {
    const store = createMockAsyncStorage();
    store.store.set(KEY_SETTINGS, JSON.stringify(settings));
    const repo = createProtectedSettings(store, null);
    expect(await repo.get()).toEqual(settings);
    expect(store.store.get(KEY_SETTINGS)).not.toContain(settings.visionApiKey);
    expect(await createProtectedSettings(store, null).get()).toEqual({
      ...settings,
      visionApiKey: '',
    });
    await repo.save({ ...settings, visionApiKey: '' });
    expect((await repo.get()).visionApiKey).toBe('');
  });
});
