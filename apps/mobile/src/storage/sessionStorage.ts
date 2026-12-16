import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthSession } from '../api/types';

const SESSION_KEY = 'scholaris.session';

/**
 * Persists the auth session (bearer token + user) across launches. Uses Expo
 * SecureStore on native and localStorage on web (SecureStore is native-only),
 * mirroring `localeStorage`.
 */
export async function readStoredSession(): Promise<AuthSession | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window === 'undefined'
          ? null
          : window.localStorage.getItem(SESSION_KEY)
        : await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (typeof parsed.token !== 'string' || !parsed.token) return null;
    if (!parsed.user || typeof parsed.user.email !== 'string') return null;
    return { token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

export async function writeStoredSession(session: AuthSession): Promise<void> {
  try {
    const raw = JSON.stringify(session);
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(SESSION_KEY, raw);
      return;
    }
    await SecureStore.setItemAsync(SESSION_KEY, raw);
  } catch {
    // Persisting the session is best-effort; never block login on it.
  }
}

export async function deleteStoredSession(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      window.localStorage.removeItem(SESSION_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    // Clearing the session is best-effort.
  }
}
