import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { PushPlatform } from '../api/types';

const PUSH_TOKEN_KEY = 'scholaris.push-token';

interface StoredPushToken {
  token: string;
  platform: PushPlatform;
  userId: number;
}

/**
 * Remembers the Expo push token last registered for the signed-in user so
 * startups do not re-register an unchanged token. Uses Expo SecureStore on
 * native and localStorage on web (SecureStore is native-only), mirroring
 * `localeStorage`.
 */
export async function readStoredPushToken(): Promise<StoredPushToken | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof window === 'undefined'
          ? null
          : window.localStorage.getItem(PUSH_TOKEN_KEY)
        : await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPushToken>;
    if (typeof parsed.token !== 'string' || !parsed.token) return null;
    if (typeof parsed.userId !== 'number') return null;
    if (parsed.platform !== 'ios' && parsed.platform !== 'android' && parsed.platform !== 'web') {
      return null;
    }
    return { token: parsed.token, platform: parsed.platform, userId: parsed.userId };
  } catch {
    return null;
  }
}

export async function writeStoredPushToken(value: StoredPushToken): Promise<void> {
  try {
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(PUSH_TOKEN_KEY, raw);
      return;
    }
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, raw);
  } catch {
    // Persisting the token is best-effort; the next start re-registers.
  }
}

export async function deleteStoredPushToken(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return;
      window.localStorage.removeItem(PUSH_TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  } catch {
    // Clearing the token is best-effort.
  }
}
