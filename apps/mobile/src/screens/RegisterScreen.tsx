import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, Input, Screen } from '../components';
import { ApiError } from '../api/client';
import { registerRequest } from '../api/auth';
import { syncPushRegistration } from '../notifications';
import { useAuthStore } from '../store/authStore';
import { colors, layout } from '../theme/tokens';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type RegisterField = 'name' | 'email' | 'password' | 'password_confirmation';

type FieldErrors = Partial<Record<RegisterField, string>>;

const EMPTY_VALUES: Record<RegisterField, string> = {
  name: '',
  email: '',
  password: '',
  password_confirmation: '',
};

/** Mirrors `rule.Email` on the server; keeps obviously malformed input local. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const setSession = useAuthStore((state) => state.setSession);

  useDocumentMeta({ title: t('register.title'), description: t('register.subtitle') });

  const [values, setValues] = useState<Record<RegisterField, string>>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const setValue = (field: RegisterField, text: string) => {
    setValues((prev) => ({ ...prev, [field]: text }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (!values.name.trim()) {
      next.name = t('register.error_name_required');
    }
    if (!values.email.trim()) {
      next.email = t('register.error_required');
    } else if (!EMAIL_PATTERN.test(values.email.trim())) {
      next.email = t('register.error_email');
    }
    if (!values.password) {
      next.password = t('register.error_required');
    } else if (values.password.length < 8) {
      next.password = t('register.error_password_min');
    }
    if (values.password_confirmation !== values.password) {
      next.password_confirmation = t('register.error_password_match');
    }
    return next;
  };

  /**
   * Maps the API's `errors` bag onto the matching fields. Messages are matched
   * rather than shown verbatim so the UI stays localized; anything unmapped
   * falls back to the general error.
   */
  const mapServerErrors = (err: ApiError): FieldErrors => {
    const errors = err.errors;
    if (!errors) return {};
    const mapped: FieldErrors = {};
    const first = (field: string): string | undefined => errors[field]?.[0];

    const nameError = first('name');
    if (nameError) mapped.name = t('register.error_name_required');

    const emailError = first('email');
    if (emailError) {
      mapped.email = /taken|already|unique/i.test(emailError)
        ? t('register.error_email_taken')
        : t('register.error_email');
    }

    const passwordError = first('password');
    if (passwordError) {
      if (/confirm|match/i.test(passwordError)) {
        mapped.password_confirmation = t('register.error_password_match');
      } else {
        mapped.password = t('register.error_password_min');
      }
    }

    const confirmationError = first('password_confirmation');
    if (confirmationError) {
      mapped.password_confirmation = t('register.error_password_match');
    }

    return mapped;
  };

  const onSubmit = async () => {
    const nextErrors = validate();
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError(undefined);
      return;
    }

    setLoading(true);
    setError(undefined);
    try {
      const session = await registerRequest({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      await setSession(session);
      // Register this device for the new session; failures are ignored.
      void syncPushRegistration();
      // Login and Register are modals pushed on top of `Main`; resetting drops
      // both so the signed-in user lands straight in the app.
      navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const mapped = mapServerErrors(err);
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
        } else {
          setError(err.message || t('register.error_generic'));
        }
      } else {
        setError(t('register.error_generic'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('register.title')}</Text>
        <Text style={styles.subtitle}>{t('register.subtitle')}</Text>

        <Card style={styles.card}>
          <Input
            label={t('register.name')}
            placeholder={t('register.name_placeholder')}
            value={values.name}
            onChangeText={(text) => setValue('name', text)}
            maxLength={255}
            errorText={fieldErrors.name}
            testID="register-name"
          />
          <Input
            label={t('login.email')}
            placeholder={t('login.email_placeholder')}
            value={values.email}
            onChangeText={(text) => setValue('email', text)}
            autoCapitalize="none"
            keyboardType="email-address"
            errorText={fieldErrors.email}
            testID="register-email"
          />
          <Input
            label={t('login.password')}
            placeholder={t('login.password_placeholder')}
            value={values.password}
            onChangeText={(text) => setValue('password', text)}
            secureTextEntry
            errorText={fieldErrors.password}
            testID="register-password"
          />
          <Input
            label={t('register.password_confirm')}
            placeholder={t('register.password_confirm_placeholder')}
            value={values.password_confirmation}
            onChangeText={(text) => setValue('password_confirmation', text)}
            secureTextEntry
            errorText={fieldErrors.password_confirmation}
            testID="register-password-confirmation"
          />
          {error ? (
            <Text
              style={styles.errorText}
              testID="register-error"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          ) : null}
          <View style={styles.actionRow}>
            <Button
              label={t('register.submit')}
              block
              loading={loading}
              disabled={loading}
              onPress={() => {
                void onSubmit();
              }}
              testID="register-submit"
            />
          </View>
        </Card>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('register.have_account')}</Text>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="link"
            accessibilityLabel={t('register.sign_in')}
            testID="register-signin-link"
            style={({ pressed }) => [styles.footerLink, pressed ? styles.footerLinkPressed : null]}
          >
            <Text style={styles.footerLinkText}>{t('register.sign_in')}</Text>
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
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.error600,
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
