import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  AdminGate,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Screen,
  StatusBadge,
  type BadgeTone,
} from '../../components';
import { useAdminScholarships } from '../../api/admin';
import type { ScholarshipStatus } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type StatusFilter = ScholarshipStatus | 'all';

const SEARCH_DEBOUNCE_MS = 300;

const statusTone: Record<ScholarshipStatus, BadgeTone> = {
  open: 'success',
  closed: 'neutral',
  announced: 'info',
  draft: 'warning',
};

const STATUSES: ScholarshipStatus[] = ['open', 'closed', 'announced', 'draft'];

export function AdminScholarshipsScreen() {
  return (
    <AdminGate>
      <AdminScholarshipsBody />
    </AdminGate>
  );
}

function AdminScholarshipsBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useHeaderTitle(t('admin.scholarships.title'));
  useDocumentMeta({
    title: t('admin.scholarships.title'),
    description: t('admin.scholarships.subtitle'),
  });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  // Debounce so the list does not hit the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(
    () => ({
      ...(status !== 'all' ? { status } : {}),
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
      sort: 'deadline',
    }),
    [status, debouncedQuery],
  );

  const {
    data,
    isLoading,
    isError,
    isFetching,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useAdminScholarships(params);

  const items = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const total = data?.pages[0]?.meta.total ?? 0;

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.scholarships.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.scholarships.subtitle')}</Text>
        <View style={styles.actionRow}>
          <Button
            label={t('admin.scholarships.add')}
            onPress={() => navigation.navigate('AdminScholarshipEdit', {})}
            testID="scholarship-add"
          />
        </View>
      </View>

      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={t('admin.scholarships.search_placeholder')}
        accessibilityLabel={t('common.search')}
        testID="scholarship-search"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('admin.scholarships.filter_status')}
      >
        <Chip
          label={t('admin.scholarships.filter_all')}
          active={status === 'all'}
          onPress={() => setStatus('all')}
          testID="scholarship-filter-all"
        />
        {STATUSES.map((item) => (
          <Chip
            key={item}
            label={t(`directory.status_${item}`)}
            active={status === item}
            onPress={() => setStatus(item)}
            testID={`scholarship-filter-${item}`}
          />
        ))}
      </ScrollView>

      <Text style={styles.resultCount} testID="scholarship-count">
        {t('admin.scholarships.result_count', { count: total })}
      </Text>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={isFetching && !isLoading}
        onRefresh={() => {
          void refetch();
        }}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="scholarships-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={t('admin.errors.load')}
                testID="scholarships-load-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="scholarships-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState title={t('admin.scholarships.empty')} testID="scholarships-empty" />
          )
        }
        renderItem={({ item }) => (
          <Card
            style={styles.card}
            onPress={() => navigation.navigate('AdminScholarshipEdit', { id: item.id })}
            testID={`scholarship-${item.id}`}
            accessibilityLabel={item.name}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <StatusBadge
                label={t(`directory.status_${item.status}`)}
                tone={statusTone[item.status]}
                testID={`scholarship-status-${item.id}`}
              />
            </View>
            <Text style={styles.meta}>{item.provider}</Text>
            <Text style={styles.meta}>
              {item.country} · {t(`directory.level_${item.level}`)}
            </Text>
            {item.deadline_at ? (
              <Text style={styles.meta}>
                {t('admin.scholarships.deadline')}:{' '}
                {formatDate(item.deadline_at, locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            ) : null}
            {item.stale_flag ? (
              <View style={styles.badges}>
                <StatusBadge
                  label={t('admin.scholarships.stale')}
                  tone="warning"
                  testID={`scholarship-stale-${item.id}`}
                />
              </View>
            ) : null}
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
  actionRow: {
    marginTop: 12,
    alignSelf: 'flex-start',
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
  resultCount: {
    paddingHorizontal: 16,
    paddingTop: 8,
    fontSize: 13,
    color: colors.textLight500,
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
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  badges: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
});
