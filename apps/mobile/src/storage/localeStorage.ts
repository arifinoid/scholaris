import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { STORAGE_KEY } from '../i18n';

/**
 * Persists the selected locale. Uses Expo SecureStore on native and
 * localStorage on web (SecureStore is native-only), so the language choice
 * survives reloads on every platform.
 */
export async function readStoredLocale(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return null;
      return window.localStorage.getItem(STORAGE_KEY);
    }
    return await SecureStore.getItemAsync(STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function writeStoredLocale(locale: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(STORAGE_KEY, locale);
      return;
    }
    await SecureStore.setItemAsync(STORAGE_KEY, locale);
  } catch {
    // Persisting the preference is best-effort; never block the UI on it.
  }
}
