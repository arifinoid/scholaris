import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, Chip, Screen } from '../components';
import { logoutRequest, updateLocale } from '../api/auth';
import { LOCALES } from '../i18n';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const APP_VERSION = '0.1.0';

export function ProfileScreen() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const clearSession = useAuthStore((state) => state.clearSession);

  const onLogout = async () => {
    try {
      // Revoke the token server-side; clear the local session either way.
      await logoutRequest(token);
    } catch {
      // Best-effort: a failed revoke must not trap the user in a session.
    }
    await clearSession();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{t('profile.title')}</Text>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.account')}</Text>
          {isAuthenticated && user ? (
            <>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.muted}>{user.email}</Text>
              <View style={styles.actionRow}>
                <Button
                  label={t('profile.logout')}
                  variant="outline"
                  onPress={() => {
                    void onLogout();
                  }}
                  testID="profile-logout"
                />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.name}>{t('profile.guest_title')}</Text>
              <Text style={styles.muted}>{t('profile.guest_hint')}</Text>
              <View style={styles.actionRow}>
                <Button
                  label={t('profile.login')}
                  onPress={() => navigation.navigate('Login')}
                  testID="profile-login"
                />
              </View>
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>{t('language.label')}</Text>
          <View style={styles.languageRow}>
            {LOCALES.map((item) => (
              <Chip
                key={item.code}
                label={t(item.labelKey)}
                active={locale === item.code}
                onPress={() => {
                  void (async () => {
                    await setLocale(item.code);
                    // Keep the server-side preference in sync when signed in;
                    // failures are ignored so the local choice still applies.
                    if (isAuthenticated) {
                      try {
                        await updateLocale(item.code);
                      } catch {
                        // Best-effort: the locale is already persisted locally.
                      }
                    }
                  })();
                }}
                testID={`language-${item.code}`}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.settings')}</Text>
          <Text style={styles.rowLabel}>{t('profile.notifications')}</Text>
          <Text style={styles.rowValue}>{t('profile.reminders')}: H-30 / H-7 / H-1</Text>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>{t('profile.about')}</Text>
          <Text style={styles.rowLabel}>{t('app.name')}</Text>
          <Text style={styles.rowValue}>
            {t('profile.version')}: {APP_VERSION}
          </Text>
        </Card>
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
    marginBottom: 16,
  },
  card: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textLight900,
  },
  muted: {
    marginTop: 2,
    fontSize: 14,
    color: colors.textLight500,
  },
  actionRow: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  languageRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
  },
  rowValue: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight600,
  },
});
