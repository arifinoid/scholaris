import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { AdminGate, Button, Card, EmptyState, Screen, StatusBadge } from '../../components';
import { useAdminScholarship, useReport, useReviewReport } from '../../api/admin';
import { parseBenefits } from '../../api/scholarships';
import type { CorrectionReportField, CorrectionReportStatus, Scholarship } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import { routeId } from '../../utils/routeId';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, 'AdminReportDetail'>;

const statusTone: Record<CorrectionReportStatus, 'warning' | 'success' | 'danger'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function AdminReportDetailScreen() {
  return (
    <AdminGate>
      <AdminReportDetailBody />
    </AdminGate>
  );
}

function AdminReportDetailBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<Route>();
  // A deep link hands over a string id; in-app navigation hands over a number.
  const id = routeId(route.params.id);

  useHeaderTitle(t('admin.reports.detail_title'));
  useDocumentMeta({ title: t('admin.reports.detail_title') });

  const report = useReport(id);
  const review = useReviewReport();
  const [rejecting, setRejecting] = useState(false);

  const item = report.data;
  const scholarship = useAdminScholarship(item?.scholarship_id);

  const data = item;

  const onReview = (status: 'approved' | 'rejected') => {
    if (id === undefined) return;

    review.mutate(
      { id, input: { status } },
      {
        onSuccess: () => navigation.goBack(),
        onSettled: () => setRejecting(false),
      },
    );
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {report.isLoading ? (
          <EmptyState title={t('common.loading')} testID="report-detail-loading" />
        ) : report.isError ? (
          <EmptyState
            title={t('common.error')}
            hint={t('admin.errors.load')}
            testID="report-detail-error"
          />
        ) : id === undefined ? (
          <EmptyState
            title={t('admin.errors.not_found')}
            hint={t('admin.errors.not_found_hint')}
            testID="report-detail-not-found"
          />
        ) : data ? (
          <>
            <Card style={styles.card}>
              <View style={styles.headerRow}>
                <Text style={styles.title}>
                  {data.scholarship?.name ?? t('admin.reports.unknown_scholarship')}
                </Text>
                <StatusBadge
                  label={t(`admin.reports.status_${data.status}`)}
                  tone={statusTone[data.status]}
                  testID="report-detail-status"
                />
              </View>
              <Text style={styles.meta}>
                {t('admin.reports.reporter', {
                  name: data.user?.name ?? t('admin.reports.unknown_user'),
                })}
              </Text>
              {data.user?.email ? <Text style={styles.meta}>{data.user.email}</Text> : null}
              <Text style={styles.meta}>
                {formatDate(data.created_at, locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>{t('admin.reports.complaint_heading')}</Text>
              <Text style={styles.rowLabel}>{t('admin.reports.field')}</Text>
              <Text style={styles.rowValue} testID="report-field">
                {t(`report.field_${data.field}`)}
              </Text>

              <Text style={styles.rowLabel}>{t('admin.reports.current_value')}</Text>
              <Text style={styles.rowValue} testID="report-current-value">
                {scholarship.isError
                  ? t('admin.reports.current_value_unavailable')
                  : currentValue(
                      scholarship.data ?? data.scholarship ?? null,
                      data.field,
                      t,
                      locale,
                    )}
              </Text>

              <Text style={styles.rowLabel}>{t('admin.reports.message')}</Text>
              <Text style={styles.message} testID="report-message">
                {data.message}
              </Text>
            </Card>

            {data.status !== 'pending' ? (
              <Card style={styles.card}>
                <Text style={styles.sectionTitle}>{t('admin.reports.review_heading')}</Text>
                <Text style={styles.meta}>
                  {t('admin.reports.reviewed_by', {
                    admin: data.reviewed_by ?? '—',
                    at: formatDate(data.updated_at, locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  })}
                </Text>
              </Card>
            ) : null}

            {review.isError ? (
              <Text
                style={styles.errorText}
                testID="report-review-error"
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
              >
                {t('admin.errors.action_failed')}
              </Text>
            ) : null}

            {data.status === 'pending' ? (
              <View style={styles.actions}>
                <Button
                  label={t('admin.reports.approve')}
                  onPress={() => onReview('approved')}
                  loading={review.isPending}
                  disabled={review.isPending}
                  block
                  testID="report-approve"
                />
                {rejecting ? (
                  <View style={styles.confirmRow}>
                    <Button
                      label={t('admin.confirm.cancel')}
                      variant="ghost"
                      onPress={() => setRejecting(false)}
                      disabled={review.isPending}
                      testID="report-reject-cancel"
                      block
                    />
                    <Button
                      label={t('admin.reports.reject')}
                      variant="destructive"
                      loading={review.isPending}
                      disabled={review.isPending}
                      onPress={() => onReview('rejected')}
                      testID="report-reject-confirm"
                      block
                    />
                  </View>
                ) : (
                  <Button
                    label={t('admin.reports.reject')}
                    variant="outline"
                    onPress={() => setRejecting(true)}
                    disabled={review.isPending}
                    block
                    testID="report-reject"
                  />
                )}
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/**
 * The fields a correction report can target. The list payload embeds a
 * `ScholarshipSummary`; the detail screen upgrades it to the full row, so the
 * value is optional until that fetch lands.
 */
type ReportScholarship = Partial<
  Pick<
    Scholarship,
    | 'name'
    | 'provider'
    | 'country'
    | 'level'
    | 'funding'
    | 'status'
    | 'deadline_at'
    | 'announced_at'
    | 'duration'
    | 'language'
    | 'eligibility_summary'
    | 'benefits'
    | 'url'
  >
>;

/**
 * The value the scholarship currently holds for the flagged field. The admin
 * compares it against the reader's message before deciding, so an unreadable
 * or absent value says so instead of showing a blank.
 */
function currentValue(
  scholarship: ReportScholarship | null,
  field: CorrectionReportField,
  t: TFunction,
  locale: string,
): string {
  if (!scholarship) return '—';

  switch (field) {
    case 'deadline_at':
    case 'announced_at': {
      const value = scholarship[field];
      return value
        ? formatDate(value, locale, { day: 'numeric', month: 'long', year: 'numeric' })
        : '—';
    }
    case 'level':
      return t(`directory.level_${scholarship.level}`);
    case 'funding':
      return t(`detail.funding_${scholarship.funding}`);
    case 'status':
      return t(`directory.status_${scholarship.status}`);
    case 'benefits': {
      const parsed = parseBenefits(scholarship.benefits);
      return parsed.length > 0 ? parsed.join(', ') : '—';
    }
    case 'other':
      return '—';
    default: {
      const value = scholarship[field];
      return value ? String(value) : '—';
    }
  }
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
  message: {
    marginTop: 2,
    fontSize: 15,
    color: colors.textLight700,
  },
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  hint: {
    marginTop: 4,
    fontSize: 12,
    color: colors.textLight400,
  },
  actions: {
    gap: 8,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 8,
  },
  errorText: {
    marginBottom: 12,
    fontSize: 13,
    color: colors.error600,
  },
});
