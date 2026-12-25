import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Screen,
  StatusBadge,
  type BadgeTone,
} from '../components';
import { useScholarshipFilters, useScholarships } from '../api/scholarships';
import type { Scholarship, ScholarshipLevel, ScholarshipStatus } from '../api/types';
import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { formatDeadline, formatNumber, formatRelativeDeadline } from '../utils/format';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type StatusFilter = ScholarshipStatus | 'all';
type LevelFilter = ScholarshipLevel | 'all';

const SEARCH_DEBOUNCE_MS = 300;

const statusTone: Record<ScholarshipStatus, BadgeTone> = {
  open: 'success',
  closed: 'neutral',
  announced: 'info',
  draft: 'warning',
};

const statuses: ScholarshipStatus[] = ['open', 'closed', 'announced', 'draft'];

export function DirectoryScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useDocumentMeta({ title: t('directory.title'), description: t('directory.subtitle') });

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [country, setCountry] = useState<string>('all');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  // Debounce the search box so we do not hit the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(
    () => ({
      ...(country !== 'all' ? { country } : {}),
      ...(level !== 'all' ? { level } : {}),
      ...(status !== 'all' ? { status } : {}),
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
      sort: 'deadline',
    }),
    [country, level, status, debouncedQuery],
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
  } = useScholarships(params);

  const { data: filterOptions } = useScholarshipFilters();

  const items = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const total = data?.pages[0]?.meta.total ?? 0;

  // `GET /meta/filters` may be unavailable while the API is being rolled out;
  // fall back to values derived from the loaded page so filters still work.
  const countries = useMemo(() => {
    if (filterOptions?.countries?.length) return filterOptions.countries;
    return Array.from(new Set(items.map((item) => item.country).filter(Boolean))).sort();
  }, [filterOptions, items]);

  const levels = useMemo(() => {
    if (filterOptions?.levels?.length) return filterOptions.levels;
    return Array.from(new Set(items.map((item) => item.level).filter(Boolean))).sort();
  }, [filterOptions, items]);

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('directory.title')}</Text>
        <Text style={styles.subtitle}>{t('directory.subtitle')}</Text>
      </View>

      <Input
        value={query}
        onChangeText={setQuery}
        placeholder={t('directory.search_placeholder')}
        accessibilityLabel={t('common.search')}
        testID="directory-search"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('directory.filter_country')}
        testID="filter-country-row"
      >
        <Chip
          label={t('directory.filter_all')}
          active={country === 'all'}
          onPress={() => setCountry('all')}
          testID="filter-country-all"
        />
        {countries.map((item) => (
          <Chip
            key={item}
            label={item}
            active={country === item}
            onPress={() => setCountry(item)}
            testID={`filter-country-${item}`}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('directory.filter_level')}
        testID="filter-level-row"
      >
        <Chip
          label={t('directory.filter_all')}
          active={level === 'all'}
          onPress={() => setLevel('all')}
          testID="filter-level-all"
        />
        {levels.map((item) => (
          <Chip
            key={item}
            label={t(`directory.level_${item}`)}
            active={level === item}
            onPress={() => setLevel(item as LevelFilter)}
            testID={`filter-level-${item}`}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
        accessibilityRole="group"
        accessibilityLabel={t('directory.filter_status')}
        testID="filter-status-row"
      >
        <Chip
          label={t('directory.filter_all')}
          active={status === 'all'}
          onPress={() => setStatus('all')}
          testID="filter-status-all"
        />
        {statuses.map((item) => (
          <Chip
            key={item}
            label={t(`directory.status_${item}`)}
            active={status === item}
            onPress={() => setStatus(item)}
            testID={`filter-status-${item}`}
          />
        ))}
      </ScrollView>

      <Text style={styles.resultCount}>
        {t('directory.results_count', { count: formatNumber(total, locale) })}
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
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} testID="directory-loading" />
          ) : isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={t('directory.error_hint')}
                testID="directory-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void refetch();
                  }}
                  testID="directory-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState
              title={t('directory.no_results')}
              hint={t('directory.no_results_hint')}
              testID="directory-empty"
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <EmptyState title={t('common.loading')} testID="directory-loading-more" />
          ) : hasNextPage ? (
            <View style={styles.footer}>
              <Button
                label={t('directory.load_more')}
                variant="outline"
                onPress={loadMore}
                testID="directory-load-more"
              />
            </View>
          ) : items.length > 0 ? (
            <Text style={styles.endLabel} testID="directory-end">
              {t('directory.end_reached')}
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => navigation.navigate('Detail', { slug: item.slug })}
            style={styles.card}
            testID={`scholarship-${item.slug}`}
          >
            <ScholarshipCardBody scholarship={item} />
          </Card>
        )}
      />
    </Screen>
  );
}

function ScholarshipCardBody({ scholarship }: { scholarship: Scholarship }) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  return (
    <>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{scholarship.name}</Text>
        <StatusBadge
          label={t(`directory.status_${scholarship.status}`)}
          tone={statusTone[scholarship.status]}
        />
      </View>
      <Text style={styles.cardProvider}>{scholarship.provider}</Text>
      <View style={styles.cardMetaRow}>
        <Text style={styles.cardMeta}>{scholarship.country}</Text>
        <Text style={styles.cardMetaDot}>·</Text>
        <Text style={styles.cardMeta}>{t(`directory.level_${scholarship.level}`)}</Text>
      </View>
      <Text style={styles.deadline}>
        {t('directory.deadline')}: {formatDeadline(scholarship.deadline_at ?? '', locale)} (
        {formatRelativeDeadline(scholarship.deadline_at ?? '', locale)})
      </Text>
    </>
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
    // react-native-web's ScrollView defaults to `flexShrink: 1`. The directory
    // column is over-constrained by the list, so a shrinkable row is squashed to
    // a fraction of its height and clips the chips; keep it at its intrinsic size.
    flexGrow: 0,
    flexShrink: 0,
    marginTop: 8,
  },
  filterContent: {
    paddingHorizontal: 16,
  },
  resultCount: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: 13,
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
  cardProvider: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight600,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  cardMeta: {
    fontSize: 13,
    color: colors.textLight500,
  },
  cardMetaDot: {
    fontSize: 13,
    color: colors.textLight600,
  },
  deadline: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary700,
  },
  centerAction: {
    alignSelf: 'center',
  },
  footer: {
    marginTop: 8,
  },
  endLabel: {
    textAlign: 'center',
    paddingVertical: 12,
    fontSize: 13,
    color: colors.textLight500,
  },
});
