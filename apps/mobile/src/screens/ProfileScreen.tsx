import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Switch as GluestackSwitch } from '@gluestack-ui/themed';
import { useTranslation } from 'react-i18next';

import { Button, Card, Chip, Screen } from '../components';
import { logoutRequest, updateLocale, useMe, useUpdateProfile } from '../api/auth';
import type { ReminderOffsets } from '../api/types';
import { LOCALES } from '../i18n';
import { useLanguage } from '../i18n/LanguageProvider';
import { unregisterDevicePushToken } from '../notifications';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const APP_VERSION = '0.1.0';

/** Matches the API default (H-30 / H-7 / H-1 / at deadline). */
const DEFAULT_REMINDER_OFFSETS: ReminderOffsets = [720, 168, 24, 0];

const OFFSET_PRESETS = [
  { hours: 720, labelKey: 'profile.offset_720' },
  { hours: 168, labelKey: 'profile.offset_168' },
  { hours: 24, labelKey: 'profile.offset_24' },
  { hours: 0, labelKey: 'profile.offset_0' },
] as const;

const StyledSwitch = GluestackSwitch as unknown as React.ComponentType<{
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  _web?: Record<string, unknown>;
}>;

export function ProfileScreen() {
  const { t } = useTranslation();
  const { locale, setLocale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const clearSession = useAuthStore((state) => state.clearSession);

  useDocumentMeta({ title: t('profile.title'), description: t('app.tagline') });

  const me = useMe({ enabled: isAuthenticated });
  const updateProfile = useUpdateProfile();

  const remindersEnabled = me.data?.reminders_enabled ?? true;
  const offsets = me.data?.reminder_offsets ?? DEFAULT_REMINDER_OFFSETS;

  const onLogout = async () => {
    // Stop push delivery first, while the bearer token is still valid.
    await unregisterDevicePushToken();
    try {
      // Revoke the token server-side; clear the local session either way.
      await logoutRequest(token);
    } catch {
      // Best-effort: a failed revoke must not trap the user in a session.
    }
    await clearSession();
  };

  const onToggleOffset = (hours: number) => {
    // The API rejects an empty selection, so keep at least one preset active.
    if (offsets.length === 1 && offsets.includes(hours)) return;
    const next: ReminderOffsets = offsets.includes(hours)
      ? offsets.filter((value) => value !== hours)
      : [...offsets, hours].sort((a, b) => b - a);
    updateProfile.mutate({ reminder_offsets: next });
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

        {isAuthenticated && user?.role === 'admin' ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>{t('admin.title')}</Text>
            <Text style={styles.rowHint}>{t('admin.profile_hint')}</Text>
            <View style={styles.actionRow}>
              <Button
                label={t('admin.open_console')}
                onPress={() => navigation.navigate('Admin')}
                testID="profile-admin-console"
              />
            </View>
          </Card>
        ) : null}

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

        {isAuthenticated ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>{t('profile.settings')}</Text>
            <View style={styles.toggleRow}>
              <View style={styles.toggleLabels}>
                <Text style={styles.rowLabel}>{t('profile.reminders_enabled')}</Text>
                <Text style={styles.rowHint}>{t('profile.reminders_hint')}</Text>
              </View>
              <StyledSwitch
                value={remindersEnabled}
                onValueChange={(next) => {
                  updateProfile.mutate({ reminders_enabled: next });
                }}
                disabled={updateProfile.isPending || me.isLoading}
                testID="reminders-enabled-switch"
                accessibilityLabel={t('profile.reminders_enabled')}
                // gluestack's Switch zeroes the web focus ring; restore a
                // visible indicator for keyboard users.
                _web={{
                  ':focusVisible': {
                    outlineWidth: 2,
                    outlineColor: '$primary700',
                    outlineStyle: 'solid',
                  },
                }}
              />
            </View>

            <Text style={[styles.rowLabel, styles.offsetsLabel]}>
              {t('profile.reminder_offsets')}
            </Text>
            <View style={styles.offsetRow}>
              {OFFSET_PRESETS.map((preset) => (
                <Chip
                  key={preset.hours}
                  label={t(preset.labelKey)}
                  active={offsets.includes(preset.hours)}
                  onPress={() => onToggleOffset(preset.hours)}
                  testID={`offset-${preset.hours}`}
                />
              ))}
            </View>

            {updateProfile.isError ? (
              <Text style={styles.errorText} testID="reminders-error">
                {t('profile.reminders_error')}
              </Text>
            ) : null}
          </Card>
        ) : null}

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
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleLabels: {
    flex: 1,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
  },
  rowHint: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  offsetsLabel: {
    marginTop: 16,
    marginBottom: 8,
  },
  offsetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.error600,
  },
  rowValue: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight600,
  },
});
