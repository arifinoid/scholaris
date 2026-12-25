import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  AdminGate,
  AdminListRow,
  Button,
  Chip,
  EmptyState,
  Screen,
  StatusBadge,
} from '../../components';
import { useAdminSources, useScrapeRuns } from '../../api/admin';
import type { ScrapeRun, ScrapeRunStatus } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type StatusFilter = ScrapeRunStatus | 'all';

const STATUSES: ScrapeRunStatus[] = ['pending', 'running', 'success', 'failed'];

const statusTone: Record<ScrapeRunStatus, 'info' | 'warning' | 'success' | 'danger'> = {
  pending: 'info',
  running: 'warning',
  success: 'success',
  failed: 'danger',
};

const PAGE_SIZE = 50;

export function AdminScrapeRunsScreen() {
  return (
    <AdminGate>
      <AdminScrapeRunsBody />
    </AdminGate>
  );
}

function AdminScrapeRunsBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useHeaderTitle(t('admin.runs.title'));
  useDocumentMeta({ title: t('admin.runs.title'), description: t('admin.runs.subtitle') });

  const [status, setStatus] = useState<StatusFilter>('all');
  const [sourceID, setSourceID] = useState<number | 'all'>('all');

  const sources = useAdminSources();
  const {
    data,
    isLoading,
    isError,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useScrapeRuns({
    ...(status !== 'all' ? { status } : {}),
    ...(sourceID !== 'all' ? { source_id: sourceID } : {}),
    per_page: PAGE_SIZE,
  });

  const sourceName = useMemo(() => {
    const map = new Map<number, string>();
    for (const source of sources.data ?? []) map.set(source.id, source.name);
    return (id: number) => map.get(id) ?? t('admin.runs.unknown_source');
  }, [sources.data, t]);

  const items = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  };

  const runSubtitle = (run: ScrapeRun): string => {
    const started = run.started_at
      ? formatDate(run.started_at, locale, {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : t('admin.runs.not_started');

    return `${started} · ${t('admin.runs.counts', {
      fetched: run.fetched_count,
      created: run.created_count,
      updated: run.updated_count,
      skipped: run.skipped_count,
    })}`;
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.runs.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.runs.subtitle')}</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('admin.runs.filter_status')}
      >
        <Chip
          label={t('admin.runs.filter_all')}
          active={status === 'all'}
          onPress={() => setStatus('all')}
          testID="run-filter-status-all"
        />
        {STATUSES.map((item) => (
          <Chip
            key={item}
            label={t(`admin.runs.status_${item}`)}
            active={status === item}
            onPress={() => setStatus(item)}
            testID={`run-filter-status-${item}`}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('admin.runs.filter_source')}
      >
        <Chip
          label={t('admin.runs.filter_all_sources')}
          active={sourceID === 'all'}
          onPress={() => setSourceID('all')}
          testID="run-filter-source-all"
        />
        {(sources.data ?? []).map((source) => (
          <Chip
            key={source.id}
            label={source.name}
            active={sourceID === source.id}
            onPress={() => setSourceID(source.id)}
            testID={`run-filter-source-${source.id}`}
          />
        ))}
      </ScrollView>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        testID="runs-list"
        refreshing={isFetching && !isLoading}
        onRefresh={() => {
          void refetch();
        }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="runs-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={t('admin.errors.load')}
                testID="runs-load-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="runs-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState title={t('admin.runs.empty')} testID="runs-empty" />
          )
        }
        renderItem={({ item }) => (
          <AdminListRow
            title={sourceName(item.source_id)}
            subtitle={runSubtitle(item)}
            trailing={
              <StatusBadge
                label={t(`admin.runs.status_${item.status}`)}
                tone={statusTone[item.status]}
                testID={`run-status-${item.id}`}
              />
            }
            trailingLabel={t(`admin.runs.status_${item.status}`)}
            onPress={() => navigation.navigate('AdminScrapeRunDetail', { id: item.id })}
            testID={`run-${item.id}`}
          />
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
    paddingBottom: 40,
  },
});
