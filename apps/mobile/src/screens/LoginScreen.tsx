import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Input, Screen } from '../components';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';

export function LoginScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const login = useAuthStore((state) => state.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);

  const onSubmit = () => {
    if (!email.trim() || !password) {
      setError(t('common.error'));
      return;
    }
    // Placeholder: call POST /auth/login and store the bearer token here.
    login(email.trim());
    navigation.goBack();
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
            errorText={error}
            testID="login-password"
          />
          <View style={styles.actionRow}>
            <Button label={t('login.submit')} block onPress={onSubmit} testID="login-submit" />
          </View>
          <View style={styles.divider} />
          <Button
            label={t('login.google')}
            variant="outline"
            block
            onPress={() => {
              // Placeholder: start the Google OAuth flow (GET /auth/google).
              login('google.user@example.com');
              navigation.goBack();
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
  footer: {
    textAlign: 'center',
    fontSize: 14,
    color: colors.textLight500,
  },
});
