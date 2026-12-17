import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { AdminGate, Button, Card, EmptyState, Screen, StatusBadge } from '../../components';
import { useRunSource, useScrapeRun } from '../../api/admin';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate, formatNumber } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import { routeId } from '../../utils/routeId';
import type { RootStackParamList } from '../../navigation/types';
import type { ScrapeRunStatus } from '../../api/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, 'AdminScrapeRunDetail'>;

const statusTone: Record<ScrapeRunStatus, 'info' | 'warning' | 'success' | 'danger'> = {
  pending: 'info',
  running: 'warning',
  success: 'success',
  failed: 'danger',
};

export function AdminScrapeRunDetailScreen() {
  return (
    <AdminGate>
      <AdminScrapeRunDetailBody />
    </AdminGate>
  );
}

function AdminScrapeRunDetailBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<Route>();
  // A deep link hands over a string id; in-app navigation hands over a number.
  const id = routeId(route.params.id);

  useHeaderTitle(t('admin.runs.detail_title'));
  useDocumentMeta({ title: t('admin.runs.detail_title') });

  const run = useScrapeRun(id);
  const runAgain = useRunSource();

  const data = run.data;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {run.isLoading ? (
          <EmptyState title={t('common.loading')} testID="run-detail-loading" />
        ) : run.isError ? (
          <EmptyState
            title={t('common.error')}
            hint={t('admin.errors.load')}
            testID="run-detail-error"
          />
        ) : id === undefined ? (
          <EmptyState
            title={t('admin.errors.not_found')}
            hint={t('admin.errors.not_found_hint')}
            testID="run-detail-not-found"
          />
        ) : data ? (
          <>
            <Card style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.title}>
                  {data.source?.name ?? t('admin.runs.unknown_source')}
                </Text>
                <StatusBadge
                  label={t(`admin.runs.status_${data.status}`)}
                  tone={statusTone[data.status]}
                  testID="run-detail-status"
                />
              </View>
              {data.source ? (
                <Text style={styles.meta}>
                  {data.source.country} · {data.source.url}
                </Text>
              ) : null}

              <View style={styles.grid}>
                <Metric
                  label={t('admin.runs.fetched')}
                  value={data.fetched_count}
                  locale={locale}
                  testID="run-metric-fetched"
                />
                <Metric
                  label={t('admin.runs.created')}
                  value={data.created_count}
                  locale={locale}
                  testID="run-metric-created"
                />
                <Metric
                  label={t('admin.runs.updated')}
                  value={data.updated_count}
                  locale={locale}
                  testID="run-metric-updated"
                />
                <Metric
                  label={t('admin.runs.skipped')}
                  value={data.skipped_count}
                  locale={locale}
                  testID="run-metric-skipped"
                />
              </View>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>{t('admin.runs.detail_heading')}</Text>
              <Text style={styles.rowLabel}>{t('admin.runs.started_at')}</Text>
              <Text style={styles.rowValue} testID="run-started-at">
                {data.started_at
                  ? formatDate(data.started_at, locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : t('admin.runs.not_started')}
              </Text>

              <Text style={styles.rowLabel}>{t('admin.runs.finished_at')}</Text>
              <Text style={styles.rowValue} testID="run-finished-at">
                {data.finished_at
                  ? formatDate(data.finished_at, locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—'}
              </Text>

              <Text style={styles.rowLabel}>{t('admin.runs.duration')}</Text>
              <Text style={styles.rowValue} testID="run-duration">
                {t('admin.runs.duration_value', { ms: formatNumber(data.duration_ms, locale) })}
              </Text>

              <Text style={styles.rowLabel}>{t('admin.runs.stale_count')}</Text>
              <Text style={styles.rowValue} testID="run-stale-count">
                {formatNumber(data.meta.stale_count, locale)}
              </Text>
            </Card>

            {data.error ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>{t('admin.runs.error_heading')}</Text>
                <Text style={styles.errorText} testID="run-error">
                  {data.error}
                </Text>
              </Card>
            ) : null}

            {runAgain.isError ? (
              <Text
                style={styles.errorText}
                testID="run-again-error"
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                {t('admin.errors.action_failed')}
              </Text>
            ) : null}

            <Button
              label={t('admin.runs.run_again')}
              onPress={() => {
                runAgain.mutate(data.source_id, {
                  onSuccess: (next) => navigation.replace('AdminScrapeRunDetail', { id: next.id }),
                });
              }}
              loading={runAgain.isPending}
              disabled={!data.source_id}
              block
              testID="run-again"
            />
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

function Metric({
  label,
  value,
  locale,
  testID,
}: {
  label: string;
  value: number;
  locale: string;
  testID: string;
}) {
  return (
    <View style={styles.metric} testID={testID}>
      <Text style={styles.metricValue}>{formatNumber(value, locale)}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  card: {
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: colors.textLight900,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  grid: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  metric: {
    flexBasis: '47%',
    flexGrow: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.backgroundLight50,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textLight900,
  },
  metricLabel: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textLight500,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  rowLabel: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textLight500,
  },
  rowValue: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.error600,
  },
});
