import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Card, Chip, EmptyState, Input, Screen, StatusBadge, type BadgeTone } from '../components';
import { useScholarshipFilters, useScholarships } from '../api/scholarships';
import type { ScholarshipLevel, ScholarshipStatus } from '../data/scholarships';
import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { formatDeadline, formatNumber, formatRelativeDeadline } from '../utils/format';
import type { RootStackParamList } from '../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type StatusFilter = ScholarshipStatus | 'all';
type LevelFilter = ScholarshipLevel | 'all';

const statusTone: Record<ScholarshipStatus, BadgeTone> = {
  open: 'success',
  closed: 'neutral',
  announced: 'info',
  draft: 'warning',
};

const statuses: ScholarshipStatus[] = ['open', 'closed', 'announced', 'draft'];
const levels: ScholarshipLevel[] = ['undergraduate', 'master', 'phd'];

export function DirectoryScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  const [query, setQuery] = useState('');
  const [country, setCountry] = useState<string | 'all'>('all');
  const [level, setLevel] = useState<LevelFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');

  const { data, isLoading, isError, refetch, isFetching } = useScholarships();
  const { data: filterOptions } = useScholarshipFilters();

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (data ?? []).filter((item) => {
      if (country !== 'all' && item.country !== country) return false;
      if (level !== 'all' && item.level !== level) return false;
      if (status !== 'all' && item.status !== status) return false;
      if (!term) return true;
      return item.name.toLowerCase().includes(term) || item.provider.toLowerCase().includes(term);
    });
  }, [data, query, country, level, status]);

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
      >
        <Chip
          label={t('directory.filter_all')}
          active={country === 'all'}
          onPress={() => setCountry('all')}
          testID="filter-country-all"
        />
        {(filterOptions?.countries ?? []).map((item) => (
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
            onPress={() => setLevel(item)}
            testID={`filter-level-${item}`}
          />
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}
        contentContainerStyle={styles.filterContent}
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
        {t('directory.results_count', { count: formatNumber(results.length, locale) })}
      </Text>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshing={isFetching}
        onRefresh={() => {
          void refetch();
        }}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} />
          ) : isError ? (
            <EmptyState title={t('common.error')} hint={t('common.retry')} />
          ) : (
            <EmptyState
              title={t('directory.no_results')}
              hint={t('directory.no_results_hint')}
              testID="directory-empty"
            />
          )
        }
        renderItem={({ item }) => (
          <Card
            onPress={() => navigation.navigate('Detail', { slug: item.slug })}
            style={styles.card}
            testID={`scholarship-${item.slug}`}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <StatusBadge
                label={t(`directory.status_${item.status}`)}
                tone={statusTone[item.status]}
              />
            </View>
            <Text style={styles.cardProvider}>{item.provider}</Text>
            <View style={styles.cardMetaRow}>
              <Text style={styles.cardMeta}>{item.country}</Text>
              <Text style={styles.cardMetaDot}>·</Text>
              <Text style={styles.cardMeta}>{t(`directory.level_${item.level}`)}</Text>
            </View>
            <Text style={styles.deadline}>
              {t('directory.deadline')}: {formatDeadline(item.deadline, locale)} (
              {formatRelativeDeadline(item.deadline, locale)})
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
    flexGrow: 0,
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
    color: colors.textLight400,
  },
  deadline: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary700,
  },
});
