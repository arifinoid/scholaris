import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Input, Screen } from '../components';
import { ApiError } from '../api/client';
import { loginRequest } from '../api/auth';
import { syncPushRegistration } from '../notifications';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { useDocumentMeta } from '../utils/useDocumentMeta';

export function LoginScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const setSession = useAuthStore((state) => state.setSession);

  useDocumentMeta({ title: t('login.title'), description: t('login.subtitle') });

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | undefined>(undefined);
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
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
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
              // Google OAuth is not implemented in the API yet; surface that
              // honestly instead of signing in a placeholder account.
              setNotice(t('login.google_unavailable'));
            }}
            testID="login-google"
          />
        </Card>

        <Text style={styles.footer}>
          {t('login.no_account')} {t('login.register')}
        </Text>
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
    textAlign: 'center',
    fontSize: 14,
    color: colors.textLight500,
  },
});
