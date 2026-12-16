import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AlertCircleIcon, ShareIcon } from '@gluestack-ui/themed';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  DeadlineCountdown,
  EmptyState,
  ReportIssueModal,
  Screen,
  SectionHeader,
  StatusBadge,
  type BadgeTone,
} from '../components';
import { ApiError } from '../api/client';
import { parseBenefits, useScholarship } from '../api/scholarships';
import { useCreateApplication } from '../api/applications';
import type { ScholarshipStatus } from '../api/types';
import { useLanguage } from '../i18n/LanguageProvider';
import { useAuthStore } from '../store/authStore';
import { colors, layout } from '../theme/tokens';
import { formatDate, formatRelativeDeadline } from '../utils/format';
import { shareScholarship } from '../utils/share';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type DetailRoute = RouteProp<RootStackParamList, 'Detail'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

const StyledShareIcon = ShareIcon as unknown as React.ComponentType<{
  color?: string;
  size?: number;
}>;

const StyledAlertIcon = AlertCircleIcon as unknown as React.ComponentType<{
  color?: string;
  size?: number;
}>;

const statusTone: Record<ScholarshipStatus, BadgeTone> = {
  open: 'success',
  closed: 'neutral',
  announced: 'info',
  draft: 'warning',
};

/** Re-render the countdown every minute so it stays accurate. */
function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function DetailScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const route = useRoute<DetailRoute>();
  const { slug } = route.params;
  const navigation = useNavigation<Navigation>();
  const now = useNow();

  const { data: scholarship, isLoading, isError, error, refetch } = useScholarship(slug);

  const detailTitle = scholarship?.name ?? t('detail.title');
  const detailDescription = scholarship
    ? [
        scholarship.provider,
        scholarship.country,
        `${t('detail.deadline')}: ${
          scholarship.deadline_at
            ? formatDate(scholarship.deadline_at, locale)
            : t('detail.no_deadline')
        }`,
      ]
        .filter(Boolean)
        .join(' · ')
    : t('detail.title');
  useDocumentMeta({ title: detailTitle, description: detailDescription });

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const createApplication = useCreateApplication();
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | undefined>(
    undefined,
  );
  const [saved, setSaved] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const isNotFound = isError && error instanceof ApiError && error.isNotFound;

  const benefits = useMemo(() => parseBenefits(scholarship?.benefits), [scholarship?.benefits]);
  const documents = useMemo(
    () => [...(scholarship?.documents ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    [scholarship?.documents],
  );
  const steps = useMemo(
    () => [...(scholarship?.steps ?? [])].sort((a, b) => a.order - b.order),
    [scholarship?.steps],
  );
  const timeline = useMemo(
    () =>
      [...(scholarship?.timeline ?? [])].sort((a, b) => {
        const left = a.event_date ? new Date(a.event_date).getTime() : 0;
        const right = b.event_date ? new Date(b.event_date).getTime() : 0;
        return left - right;
      }),
    [scholarship?.timeline],
  );

  if (isLoading) {
    return (
      <Screen>
        <EmptyState title={t('common.loading')} testID="detail-loading" />
      </Screen>
    );
  }

  if (isNotFound) {
    return (
      <Screen>
        <EmptyState
          title={t('detail.not_found')}
          hint={t('detail.not_found_hint')}
          testID="detail-not-found"
        />
      </Screen>
    );
  }

  if (isError || !scholarship) {
    return (
      <Screen>
        <EmptyState title={t('common.error')} hint={t('detail.error_hint')} testID="detail-error" />
        <View style={styles.centerAction}>
          <Button
            label={t('common.retry')}
            onPress={() => {
              void refetch();
            }}
            testID="detail-retry"
          />
        </View>
      </Screen>
    );
  }

  const onShare = () => {
    if (!scholarship) return;
    void shareScholarship({
      slug: scholarship.slug,
      name: scholarship.name,
      url: scholarship.url,
    });
  };

  const sourceUrl = scholarship.url ?? scholarship.source?.url ?? '';
  const sourceName = scholarship.source?.name ?? scholarship.provider;

  const onSaveToTracker = () => {
    if (!scholarship) return;
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
    setNotice(undefined);
    createApplication.mutate(
      { scholarship_id: scholarship.id },
      {
        onSuccess: () => {
          setSaved(true);
          setNotice({ text: t('detail.saved_to_tracker'), tone: 'success' });
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 409) {
            setNotice({ text: t('detail.already_tracking'), tone: 'success' });
            return;
          }
          setNotice({
            text: err instanceof ApiError ? err.message : t('detail.save_error'),
            tone: 'error',
          });
        },
      },
    );
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{scholarship.name}</Text>
            <Text style={styles.provider}>{scholarship.provider}</Text>
          </View>
          <StatusBadge
            label={t(`directory.status_${scholarship.status}`)}
            tone={statusTone[scholarship.status]}
            testID="detail-status"
          />
          <Pressable
            onPress={onShare}
            testID="detail-share"
            accessibilityRole="button"
            accessibilityLabel={t('detail.share')}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={styles.shareButton}
          >
            <StyledShareIcon color={colors.primary700} size={22} />
          </Pressable>
          <Pressable
            onPress={() => setReportOpen(true)}
            testID="detail-report"
            accessibilityRole="button"
            accessibilityLabel={t('detail.report_issue')}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={styles.shareButton}
          >
            <StyledAlertIcon color={colors.primary700} size={22} />
          </Pressable>
        </View>

        {scholarship.stale_flag ? (
          <Text style={styles.staleNotice} testID="detail-stale">
            {t('detail.stale_notice')}
          </Text>
        ) : null}

        <Card style={styles.card} testID="detail-tracker">
          <Button
            label={
              saved
                ? t('detail.saved')
                : createApplication.isPending
                  ? t('application_detail.saving')
                  : t('detail.save_to_tracker')
            }
            block
            loading={createApplication.isPending}
            disabled={saved || createApplication.isPending}
            onPress={onSaveToTracker}
            testID="detail-save-tracker"
          />
          {notice ? (
            <Text
              style={[
                styles.notice,
                notice.tone === 'error' ? styles.noticeError : styles.noticeSuccess,
              ]}
              testID="detail-tracker-notice"
              accessibilityLiveRegion="polite"
            >
              {notice.text}
            </Text>
          ) : null}
        </Card>

        <Card style={styles.card} testID="detail-meta">
          <Text style={styles.label}>{t('detail.deadline')}</Text>
          <Text style={styles.value}>{formatDate(scholarship.deadline_at ?? '', locale)}</Text>
          <DeadlineCountdown
            deadline={scholarship.deadline_at}
            now={now}
            style={styles.countdown}
            testID="detail-countdown"
          />

          <Text style={styles.label}>{t('detail.country')}</Text>
          <Text style={styles.value}>{scholarship.country}</Text>

          <Text style={styles.label}>{t('detail.level')}</Text>
          <Text style={styles.value}>{t(`directory.level_${scholarship.level}`)}</Text>

          <Text style={styles.label}>{t('detail.funding')}</Text>
          <Text style={styles.value}>{t(`detail.funding_${scholarship.funding}`)}</Text>

          {scholarship.duration ? (
            <>
              <Text style={styles.label}>{t('detail.duration')}</Text>
              <Text style={styles.value}>{scholarship.duration}</Text>
            </>
          ) : null}

          {scholarship.language ? (
            <>
              <Text style={styles.label}>{t('detail.language')}</Text>
              <Text style={styles.value}>{scholarship.language}</Text>
            </>
          ) : null}

          {scholarship.announced_at ? (
            <>
              <Text style={styles.label}>{t('detail.announced_at')}</Text>
              <Text style={styles.value}>{formatDate(scholarship.announced_at, locale)}</Text>
            </>
          ) : null}
        </Card>

        <SectionHeader title={t('detail.about')} />
        <Card style={styles.card}>
          <Text style={styles.label}>{t('detail.eligibility')}</Text>
          <Text style={styles.body}>
            {scholarship.eligibility_summary ?? t('detail.no_eligibility')}
          </Text>
          {benefits.length ? (
            <>
              <Text style={[styles.label, styles.sectionGap]}>{t('detail.benefits')}</Text>
              {benefits.length === 1 ? (
                <Text style={styles.body}>{benefits[0]}</Text>
              ) : (
                <View style={styles.benefitList}>
                  {benefits.map((benefit) => (
                    <Text key={benefit} style={styles.benefitItem}>
                      • {benefit}
                    </Text>
                  ))}
                </View>
              )}
            </>
          ) : null}
        </Card>

        <SectionHeader title={t('detail.documents')} />
        {documents.length ? (
          <Card style={styles.card} padded={false}>
            {documents.map((doc, index) => (
              <View key={doc.id} style={[styles.listRow, index > 0 ? styles.listRowBorder : null]}>
                <View style={styles.listRowText}>
                  <Text style={styles.listRowTitle}>{doc.name}</Text>
                  {doc.description ? (
                    <Text style={styles.listRowSubtitle}>{doc.description}</Text>
                  ) : null}
                </View>
                <StatusBadge
                  label={t(
                    doc.is_required ? 'detail.document_required' : 'detail.document_optional',
                  )}
                  tone={doc.is_required ? 'info' : 'neutral'}
                />
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState title={t('detail.no_documents')} />
        )}

        <SectionHeader title={t('detail.steps')} />
        {steps.length ? (
          <Card style={styles.card}>
            {steps.map((step) => (
              <View key={step.id} style={styles.stepRow}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{step.order}</Text>
                </View>
                <View style={styles.listRowText}>
                  <Text style={styles.listRowTitle}>{step.title}</Text>
                  {step.description ? (
                    <Text style={styles.listRowSubtitle}>{step.description}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState title={t('detail.no_steps')} />
        )}

        <SectionHeader title={t('detail.timeline')} />
        {timeline.length ? (
          <Card style={styles.card}>
            {timeline.map((event) => (
              <View key={event.id} style={styles.timelineRow}>
                <Text style={styles.timelineDate}>
                  {event.event_date ? formatRelativeDeadline(event.event_date, locale) : '—'}
                </Text>
                <View style={styles.listRowText}>
                  <Text style={styles.listRowTitle}>{event.label}</Text>
                  {event.description ? (
                    <Text style={styles.listRowSubtitle}>{event.description}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState title={t('detail.no_timeline')} />
        )}

        <SectionHeader title={t('detail.source')} />
        <Card style={styles.card}>
          <Text style={styles.listRowTitle}>{sourceName}</Text>
          {scholarship.source?.country ? (
            <Text style={styles.listRowSubtitle}>{scholarship.source.country}</Text>
          ) : null}
          {sourceUrl ? (
            <View style={styles.centerAction}>
              <Button
                label={t('detail.view_source')}
                variant="outline"
                onPress={() => {
                  void Linking.openURL(sourceUrl);
                }}
                testID="detail-open-source"
              />
            </View>
          ) : null}
        </Card>
      </ScrollView>

      <ReportIssueModal
        visible={reportOpen}
        scholarshipId={scholarship.id}
        isAuthenticated={isAuthenticated}
        onClose={() => setReportOpen(false)}
        onRequireLogin={() => navigation.navigate('Login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 8,
  },
  headerText: {
    flex: 1,
  },
  shareButton: {
    minWidth: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textLight900,
  },
  provider: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight500,
  },
  staleNotice: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: colors.backgroundLightWarning,
    color: colors.warning800,
    fontSize: 13,
    overflow: 'hidden',
  },
  notice: {
    marginTop: 8,
    fontSize: 13,
    textAlign: 'center',
  },
  noticeSuccess: {
    color: colors.success700,
  },
  noticeError: {
    color: colors.error600,
  },
  card: {
    marginBottom: 8,
  },
  label: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: {
    marginTop: 2,
    fontSize: 15,
    color: colors.textLight900,
  },
  countdown: {
    marginTop: 4,
  },
  sectionGap: {
    marginTop: 16,
  },
  body: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textLight700,
  },
  benefitList: {
    marginTop: 8,
    gap: 6,
  },
  benefitItem: {
    fontSize: 14,
    color: colors.textLight700,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    gap: 12,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight200,
  },
  listRowText: {
    flex: 1,
  },
  listRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight900,
  },
  listRowSubtitle: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textLight500,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 8,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary700,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
  },
  timelineDate: {
    // Grow with the text instead of clipping relative dates at large font scales.
    minWidth: 110,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary700,
  },
  centerAction: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
});
