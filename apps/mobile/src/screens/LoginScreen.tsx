import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, Input, Screen } from '../components';
import { ApiError } from '../api/client';
import { loginRequest } from '../api/auth';
import { redirectToGoogleAuth } from '../auth/googleAuth';
import { syncPushRegistration } from '../notifications';
import { useAuthStore } from '../store/authStore';
import { colors, layout } from '../theme/tokens';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type LoginRoute = RouteProp<RootStackParamList, 'Login'>;

interface LoginScreenProps {
  /** Injected by the navigator; `notice` carries a Google callback message. */
  route?: LoginRoute;
}

export function LoginScreen({ route }: LoginScreenProps) {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const setSession = useAuthStore((state) => state.setSession);

  useDocumentMeta({ title: t('login.title'), description: t('login.subtitle') });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(route?.params?.notice);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      setError(t('login.error_required'));
      return;
    }

    setLoading(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const session = await loginRequest(email.trim(), password);
      await setSession(session);
      // Register this device for the new session; failures are ignored.
      void syncPushRegistration();
      navigation.goBack();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 422)) {
        setError(t('login.error_invalid'));
      } else {
        setError(err instanceof ApiError ? err.message : t('common.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('login.title')}</Text>
        <Text style={styles.subtitle}>{t('login.subtitle')}</Text>

        <Card style={styles.card}>
          <Input
            label={t('login.email')}
            placeholder={t('login.email_placeholder')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            testID="login-email"
          />
          <Input
            label={t('login.password')}
            placeholder={t('login.password_placeholder')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            testID="login-password"
          />
          {error ? (
            <Text
              style={styles.errorText}
              testID="login-error"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
          {notice ? (
            <Text
              style={styles.notice}
              testID="login-notice"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {notice}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            <Button
              label={t('login.submit')}
              block
              loading={loading}
              disabled={loading}
              onPress={() => {
                void onSubmit();
              }}
              testID="login-submit"
            />
          </View>
          <View style={styles.divider} />
          <Button
            label={t('login.google')}
            variant="outline"
            block
            onPress={() => {
              // Web hands the whole page to the API's Google endpoint; the API
              // redirects back to /auth/callback with the result in the
              // fragment. Native keeps the honest notice until a provider
              // registration and deep link are added (a declared follow-up).
              if (Platform.OS === 'web') {
                redirectToGoogleAuth();
                return;
              }
              setNotice(t('login.google_unavailable'));
            }}
            testID="login-google"
          />
        </Card>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('login.no_account')}</Text>
          <Pressable
            onPress={() => navigation.navigate('Register')}
            accessibilityRole="link"
            accessibilityLabel={t('login.register')}
            testID="login-register-link"
            style={({ pressed }) => [styles.footerLink, pressed ? styles.footerLinkPressed : null]}
          >
            <Text style={styles.footerLinkText}>{t('login.register')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textLight900,
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 14,
    color: colors.textLight500,
  },
  card: {
    marginBottom: 16,
  },
  actionRow: {
    marginTop: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight200,
    marginVertical: 16,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.error600,
  },
  notice: {
    marginTop: 8,
    fontSize: 13,
    color: colors.warning700,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
    minHeight: layout.minTouchTarget,
  },
  footerText: {
    fontSize: 14,
    color: colors.textLight500,
  },
  footerLink: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  footerLinkPressed: {
    opacity: 0.7,
  },
  footerLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary600,
  },
});
