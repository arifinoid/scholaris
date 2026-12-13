import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import i18n, { DEFAULT_LOCALE, isLocaleCode, type LocaleCode } from '../i18n';
import { readStoredLocale, writeStoredLocale } from '../storage/localeStorage';

interface LanguageContextValue {
  locale: LocaleCode;
  setLocale: (locale: LocaleCode) => Promise<void>;
  t: TFunction;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export interface LanguageProviderProps {
  children: ReactNode;
}

/**
 * Owns the active locale, keeps i18next in sync and persists the choice.
 * All UI copy is read through the `t` function provided here (or
 * `useTranslation`); screens never hardcode strings.
 */
export function LanguageProvider({ children }: LanguageProviderProps) {
  const { t, i18n: i18nInstance } = useTranslation();
  const [locale, setLocaleState] = useState<LocaleCode>(
    isLocaleCode(i18nInstance.language) ? i18nInstance.language : DEFAULT_LOCALE,
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await readStoredLocale();
      if (cancelled || !stored || !isLocaleCode(stored) || stored === locale) return;
      await i18nInstance.changeLanguage(stored);
      setLocaleState(stored);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback(async (next: LocaleCode) => {
    await i18n.changeLanguage(next);
    setLocaleState(next);
    await writeStoredLocale(next);
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
