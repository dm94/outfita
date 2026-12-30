import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isPreferencesShape,
  preferencesRepository,
} from '../../src/data/repositories/preferencesRepository';
import { setActiveLanguage, translate } from '../../src/i18n';
import { en, type TranslationKey } from '../../src/i18n/en';
import { es } from '../../src/i18n/es';
import { buildAiRecPrompt } from '../../src/services/aiRecommenderClient';
import { buildVisionPrompt } from '../../src/services/visionClient';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn() }));

afterEach(() => {
  setActiveLanguage('en');
  jest.restoreAllMocks();
});

test('Spanish keeps the same placeholders as English', () => {
  const tokens = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(en) as TranslationKey[]) {
    expect({ key, tokens: tokens(es[key]) }).toEqual({ key, tokens: tokens(en[key]) });
  }
});

test('uses singular only for one item', () => {
  expect(translate('es', 'common.items', { count: 1 })).toBe('1 prenda');
  expect(translate('es', 'common.items', { count: 0 })).toBe('0 prendas');
});

test('upgrades old preferences using device language and respects explicit language', async () => {
  const options = new Intl.DateTimeFormat().resolvedOptions();
  jest
    .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockReturnValue({ ...options, locale: 'es-MX' });
  const old = { themeMode: 'dark', weightUnit: 'lb' };
  expect(isPreferencesShape(old)).toBe(false);
  for (const language of [undefined, 'en']) {
    jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ ...old, language }));
    expect(await preferencesRepository.getPreferences()).toEqual({
      ...old,
      language: language ?? 'es',
    });
  }
});

test('AI prompts follow language changes and retain category identifiers', () => {
  setActiveLanguage('es');
  expect(buildAiRecPrompt('[]', 20)).toContain('Spanish');
  expect(buildVisionPrompt()).toContain('Spanish');
  expect(buildVisionPrompt()).toContain('t_shirt');
  setActiveLanguage('en');
  expect(buildVisionPrompt()).toContain('English');
});
