import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Screen } from '../components';
import { ApiError } from '../api/client';
import { useMarkNotificationRead, useNotifications } from '../api/notifications';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { formatDate } from '../utils/format';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

export function NotificationCenterScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useDocumentMeta({
    title: t('notifications.title'),
    description: t('notifications.subtitle'),
  });

  const { data, isLoading, isError, error, refetch, isFetching } = useNotifications(
    { per_page: 20 },
    { enabled: isAuthenticated },
  );
  const markRead = useMarkNotificationRead();

  const notifications = data?.data ?? [];

  if (!isAuthenticated) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>{t('notifications.title')}</Text>
          <Text style={styles.subtitle}>{t('notifications.subtitle')}</Text>
        </View>
        <EmptyState
          title={t('notifications.guest_title')}
          hint={t('notifications.guest_hint')}
          testID="notifications-guest"
        />
        <View style={styles.centerAction}>
          <Button
            label={t('notifications.login')}
            onPress={() => navigation.navigate('Login')}
            testID="notifications-login"
          />
        </View>
      </Screen>
    );
  }

  const isNotFound = isError && error instanceof ApiError && error.isNotFound;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('notifications.title')}</Text>
        <Text style={styles.subtitle}>{t('notifications.subtitle')}</Text>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={isFetching && !isLoading}
        onRefresh={() => {
          void refetch();
        }}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="notifications-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={
                  isNotFound ? t('notifications.not_found_hint') : t('notifications.error_hint')
                }
                testID="notifications-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="notifications-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState
              title={t('notifications.empty')}
              hint={t('notifications.empty_hint')}
              testID="notifications-empty"
            />
          )
        }
        renderItem={({ item }) => {
          const unread = item.read_at === null;
          return (
            <Card
              onPress={() => {
                if (unread) markRead.mutate(item.id);
              }}
              style={unread ? styles.unreadCard : styles.readCard}
              testID={`notification-${item.id}`}
              accessibilityLabel={
                unread ? `${item.title}, ${t('notifications.unread')}` : item.title
              }
            >
              <View style={styles.row}>
                <View style={styles.rowMain}>
                  <Text style={unread ? styles.unreadTitle : styles.readTitle}>{item.title}</Text>
                  <Text style={styles.body}>{item.body}</Text>
                  <Text style={styles.meta}>{formatDate(item.created_at, locale)}</Text>
                </View>
                {unread ? (
                  // The unread state is announced through the card's label; the
                  // dot is decorative and must not add a second, child label.
                  <View testID={`notification-unread-${item.id}`} style={styles.unreadDot} />
                ) : null}
              </View>
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.textLight900,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight500,
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  unreadCard: {
    backgroundColor: colors.primary50,
    borderColor: colors.primary200,
  },
  readCard: {
    backgroundColor: colors.backgroundLight0,
    borderColor: colors.borderLight200,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  rowMain: {
    flex: 1,
  },
  unreadTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textLight900,
  },
  readTitle: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textLight700,
  },
  body: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight600,
  },
  meta: {
    marginTop: 6,
    fontSize: 12,
    color: colors.textLight600,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary600,
    marginTop: 5,
  },
  centerAction: {
    alignSelf: 'center',
    marginTop: 8,
  },
});
