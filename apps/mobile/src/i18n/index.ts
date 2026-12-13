import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import id from './locales/id.json';

export const LOCALES = [
  { code: 'id', labelKey: 'language.id' },
  { code: 'en', labelKey: 'language.en' },
] as const;

export type LocaleCode = (typeof LOCALES)[number]['code'];

export const DEFAULT_LOCALE: LocaleCode = 'id';
export const FALLBACK_LOCALE: LocaleCode = 'en';
export const STORAGE_KEY = 'scholaris.locale';

void i18n.use(initReactI18next).init({
  resources: {
    id: { translation: id },
    en: { translation: en },
  },
  lng: DEFAULT_LOCALE,
  fallbackLng: FALLBACK_LOCALE,
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

export const isLocaleCode = (value: string | null | undefined): value is LocaleCode =>
  value === 'id' || value === 'en';

export default i18n;
