import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { Screen } from '../components';
import { fetchMe } from '../api/auth';
import { syncPushRegistration } from '../notifications';
import { useAuthStore } from '../store/authStore';
import { clearAuthFragment, readAuthFragment } from '../auth/googleAuth';
import { colors } from '../theme/tokens';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/** Maps the API's `#error=` code to a localized message. */
function errorMessage(t: TFunction, code: string | undefined): string {
  switch (code) {
    case 'cancelled':
      return t('auth_callback.error_cancelled');
    case 'expired':
      return t('auth_callback.error_expired');
    case 'unverified':
      return t('auth_callback.error_unverified');
    case 'provider':
      return t('auth_callback.error_provider');
    default:
      return t('auth_callback.error_generic');
  }
}

/**
 * Target of the Google OAuth redirect. The API returns the bearer token (or an
 * error code) in the URL fragment; React Navigation cannot parse fragments, so
 * the fragment is read from `window.location.hash` once on mount.
 */
export function AuthCallbackScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const setSession = useAuthStore((state) => state.setSession);

  useDocumentMeta({ title: t('auth_callback.title') });

  const [error, setError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  // The effect can re-run when `t` changes; the fragment must be consumed once.
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const { token, error: code } = readAuthFragment();
    // Consume and strip in the same tick: the fragment holds a bearer token and
    // must not stay in the address bar or history, even if the exchange fails.
    clearAuthFragment();

    if (token) {
      void (async () => {
        try {
          const user = await fetchMe(token);
          await setSession({ user, token });
          // Register this device for the new session; failures are ignored.
          void syncPushRegistration();
          navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
        } catch {
          setError(t('auth_callback.error_generic'));
          setLoading(false);
        }
      })();
      return;
    }

    setError(errorMessage(t, code));
    setLoading(false);
  }, [navigation, setSession, t]);

  // Render the alert before leaving: navigating in the same tick as the state
  // update would unmount the screen before a screen reader can announce it.
  // Reset (not navigate) drops this route, so going back from Login does not
  // reveal the callback again.
  useEffect(() => {
    if (!error) return;
    navigation.reset({
      index: 1,
      routes: [{ name: 'Main' }, { name: 'Login', params: { notice: error } }],
    });
  }, [error, navigation]);

  return (
    <Screen>
      <View style={styles.content} testID="auth-callback">
        {loading ? <Text style={styles.text}>{t('auth_callback.loading')}</Text> : null}
        {error ? (
          <Text
            style={styles.errorText}
            testID="auth-callback-error"
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  text: {
    fontSize: 14,
    color: colors.textLight500,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 14,
    color: colors.error600,
    textAlign: 'center',
  },
});
