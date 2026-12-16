import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Screen, StatusBadge, type BadgeTone } from '../components';
import { ApiError } from '../api/client';
import { useApplications } from '../api/applications';
import type { ApplicationStatus } from '../api/types';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme/tokens';
import { formatDate } from '../utils/format';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const statusTone: Record<ApplicationStatus, BadgeTone> = {
  researching: 'neutral',
  documents: 'warning',
  ready: 'info',
  submitted: 'info',
  interview: 'warning',
  accepted: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
};

export function TrackerScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useDocumentMeta({ title: t('tracker.title'), description: t('tracker.subtitle') });

  const { data, isLoading, isError, error, refetch, isFetching } = useApplications(
    { per_page: 100 },
    { enabled: isAuthenticated },
  );

  const applications = data?.data ?? [];

  if (!isAuthenticated) {
    return (
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>{t('tracker.title')}</Text>
          <Text style={styles.subtitle}>{t('tracker.subtitle')}</Text>
        </View>
        <EmptyState
          title={t('tracker.guest_title')}
          hint={t('tracker.guest_hint')}
          testID="tracker-guest"
        />
        <View style={styles.centerAction}>
          <Button
            label={t('tracker.login')}
            onPress={() => navigation.navigate('Login')}
            testID="tracker-login"
          />
        </View>
      </Screen>
    );
  }

  const isNotFound = isError && error instanceof ApiError && error.isNotFound;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('tracker.title')}</Text>
        <Text style={styles.subtitle}>{t('tracker.subtitle')}</Text>
      </View>

      <FlatList
        data={applications}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={isFetching && !isLoading}
        onRefresh={() => {
          void refetch();
        }}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="tracker-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={isNotFound ? t('application_detail.not_found_hint') : t('detail.error_hint')}
                testID="tracker-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="tracker-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState
              title={t('tracker.empty')}
              hint={t('tracker.empty_hint')}
              testID="tracker-empty"
            />
          )
        }
        renderItem={({ item }) => {
          const { progress } = item;
          const ready = progress.ready + progress.uploaded;
          return (
            <Card
              onPress={() => navigation.navigate('ApplicationDetail', { id: item.id })}
              style={styles.card}
              testID={`application-${item.id}`}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.scholarship.name}</Text>
                <StatusBadge
                  label={t(`tracker.status_${item.status}`)}
                  tone={statusTone[item.status]}
                />
              </View>
              <Text style={styles.progress}>
                {t('tracker.progress')}:{' '}
                {t('tracker.documents_ready', { ready, total: progress.total })}
              </Text>
              {item.applied_at ? (
                <Text style={styles.meta}>
                  {t('tracker.applied_at')}: {formatDate(item.applied_at, locale)}
                </Text>
              ) : null}
              {item.notes ? (
                <Text style={styles.notes}>
                  {t('tracker.notes')}: {item.notes}
                </Text>
              ) : null}
            </Card>
          );
        }}
        ListFooterComponent={
          applications.length ? (
            <View style={styles.footer}>
              <Button
                label={t('tracker.add_first')}
                variant="outline"
                onPress={() => navigation.navigate('Main', { screen: 'Directory' })}
              />
            </View>
          ) : undefined
        }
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
  card: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textLight900,
  },
  progress: {
    marginTop: 8,
    fontSize: 13,
    color: colors.textLight600,
  },
  meta: {
    marginTop: 6,
    fontSize: 13,
    color: colors.textLight500,
  },
  notes: {
    marginTop: 6,
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.textLight500,
  },
  footer: {
    marginTop: 8,
  },
  centerAction: {
    alignSelf: 'center',
    marginTop: 8,
  },
});
