import { useCallback, useMemo } from 'react';
import { localeFor, translate, type Language, type TFunction } from '../../i18n';
import { useTheme } from '../theme/useTheme';

export interface I18nValue {
  readonly language: Language;
  readonly setLanguage: (language: Language) => void;
  readonly t: TFunction;
  readonly locale: string;
}

export function useI18n(): I18nValue {
  const { preferences, setLanguage } = useTheme();
  const language = preferences.language;

  const t = useCallback<TFunction>((key, params) => translate(language, key, params), [language]);
  const locale = localeFor(language);
  return useMemo(() => ({ language, setLanguage, t, locale }), [language, setLanguage, t, locale]);
}
