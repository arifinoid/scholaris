import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { AdminGate, Button, Card, Chip, EmptyState, Screen, StatusBadge } from '../../components';
import { useReports } from '../../api/admin';
import type { CorrectionReportStatus } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type StatusFilter = CorrectionReportStatus | 'all';

const STATUSES: CorrectionReportStatus[] = ['pending', 'approved', 'rejected'];

const statusTone: Record<CorrectionReportStatus, 'warning' | 'success' | 'danger'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

const PAGE_SIZE = 50;

export function AdminReportsScreen() {
  return (
    <AdminGate>
      <AdminReportsBody />
    </AdminGate>
  );
}

function AdminReportsBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useHeaderTitle(t('admin.reports.title'));
  useDocumentMeta({
    title: t('admin.reports.title'),
    description: t('admin.reports.subtitle'),
  });

  // The queue opens on the work that needs doing; an admin who wants the
  // archive picks another status explicitly.
  const [status, setStatus] = useState<StatusFilter>('pending');

  const {
    data,
    isLoading,
    isError,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useReports({
    ...(status !== 'all' ? { status } : {}),
    per_page: PAGE_SIZE,
  });

  const items = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.reports.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.reports.subtitle')}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('admin.reports.filter_status')}
      >
        {STATUSES.map((item) => (
          <Chip
            key={item}
            label={t(`admin.reports.status_${item}`)}
            active={status === item}
            onPress={() => setStatus(item)}
            testID={`report-filter-${item}`}
          />
        ))}
        <Chip
          label={t('admin.reports.filter_all')}
          active={status === 'all'}
          onPress={() => setStatus('all')}
          testID="report-filter-all"
        />
      </ScrollView>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        testID="reports-list"
        refreshing={isFetching && !isLoading}
        onRefresh={() => {
          void refetch();
        }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="reports-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={t('admin.errors.load')}
                testID="reports-load-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="reports-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState title={t('admin.reports.empty')} testID="reports-empty" />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() => navigation.navigate('AdminReportDetail', { id: item.id })}
            testID={`report-${item.id}`}
            accessibilityLabel={`${item.scholarship?.name ?? ''}, ${t(
              `report.field_${item.field}`,
            )}`}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>
                {item.scholarship?.name ?? t('admin.reports.unknown_scholarship')}
              </Text>
              <StatusBadge
                label={t(`admin.reports.status_${item.status}`)}
                tone={statusTone[item.status]}
                testID={`report-status-${item.id}`}
              />
            </View>
            <Text style={styles.meta}>
              {t('admin.reports.reporter', {
                name: item.user?.name ?? t('admin.reports.unknown_user'),
              })}
            </Text>
            <Text style={styles.meta}>
              {t('admin.reports.field')}: {t(`report.field_${item.field}`)}
            </Text>
            <Text style={styles.message} numberOfLines={2}>
              {item.message}
            </Text>
            <Text style={styles.meta}>
              {formatDate(item.created_at, locale, {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </Card>
        )}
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
  filterRow: {
    // See DirectoryScreen.filterRow: a shrinkable row is squashed on web.
    flexGrow: 0,
    flexShrink: 0,
    marginTop: 8,
  },
  filterContent: {
    paddingHorizontal: 16,
  },
  centerAction: {
    alignSelf: 'center',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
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
  message: {
    marginTop: 8,
    fontSize: 14,
    color: colors.textLight700,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
});
