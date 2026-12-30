import { en, type TranslationKey } from './en';
import { es } from './es';

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

export type TranslateParams = Record<string, string | number>;
export type TFunction = (key: MessageKey, params?: TranslateParams) => string;

type PluralBase<K> = K extends `${infer Base}.one` ? Base : never;
export type MessageKey = TranslationKey | PluralBase<TranslationKey>;

const DICTIONARIES: Record<Language, Record<string, string>> = {
  en,
  es: es as Record<string, string>,
};

let activeLanguage: Language = 'en';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);
}

export function setActiveLanguage(language: Language): void {
  activeLanguage = language;
}

export function getActiveLanguage(): Language {
  return activeLanguage;
}

export function detectDeviceLanguage(): Language {
  try {
    const intlLocale =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : '';
    const navLocale =
      typeof navigator !== 'undefined' && navigator.language ? navigator.language : '';
    const tag = (intlLocale || navLocale || 'en').toLowerCase();
    return tag.startsWith('es') ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

function interpolate(template: string, params: TranslateParams | undefined): string {
  if (params === undefined) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export function translate(language: Language, key: MessageKey, params?: TranslateParams): string {
  const dictionary = DICTIONARIES[language] ?? DICTIONARIES.en;
  let fullKey: string = key;
  if (typeof params?.count === 'number') {
    const candidate = `${key}.${params.count === 1 ? 'one' : 'other'}`;
    if (candidate in dictionary) fullKey = candidate;
  }
  const template = dictionary[fullKey] ?? DICTIONARIES.en[fullKey] ?? key;
  return interpolate(template, params);
}

/** Translate using the active app language (defaults to English). */
export function t(key: MessageKey, params?: TranslateParams): string {
  return translate(activeLanguage, key, params);
}

export function localeFor(language: Language): string {
  return language === 'es' ? 'es-ES' : 'en-GB';
}

export type { TranslationKey };
