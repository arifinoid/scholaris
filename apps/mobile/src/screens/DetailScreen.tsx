import React from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Screen, SectionHeader, StatusBadge } from '../components';
import { useScholarship } from '../api/scholarships';
import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { formatDate } from '../utils/format';
import type { RootStackParamList } from '../navigation/types';

type DetailRoute = RouteProp<RootStackParamList, 'Detail'>;

export function DetailScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const route = useRoute<DetailRoute>();
  const { slug } = route.params;

  const { data: scholarship, isLoading, isError, refetch } = useScholarship(slug);

  if (isLoading) {
    return (
      <Screen>
        <EmptyState title={t('common.loading')} />
      </Screen>
    );
  }

  if (isError || !scholarship) {
    return (
      <Screen>
        <EmptyState title={t('common.error')} hint={t('common.retry')} testID="detail-error" />
        <View style={styles.centerAction}>
          <Button
            label={t('common.retry')}
            onPress={() => {
              void refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{scholarship.name}</Text>
            <Text style={styles.provider}>{scholarship.provider}</Text>
          </View>
          <StatusBadge label={t(`directory.status_${scholarship.status}`)} tone="success" />
        </View>

        <Card style={styles.card}>
          <Text style={styles.label}>{t('detail.deadline')}</Text>
          <Text style={styles.value}>{formatDate(scholarship.deadline, locale)}</Text>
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
          <Text style={styles.label}>{t('detail.funding')}</Text>
          <Text style={styles.value}>{scholarship.funding}</Text>
        </Card>

        <SectionHeader title={t('detail.about')} />
        <Card style={styles.card}>
          <Text style={styles.body}>{scholarship.eligibilitySummary}</Text>
          {scholarship.benefits?.length ? (
            <View style={styles.benefitList}>
              {scholarship.benefits.map((benefit) => (
                <Text key={benefit} style={styles.benefitItem}>
                  • {benefit}
                </Text>
              ))}
            </View>
          ) : null}
        </Card>

        <SectionHeader title={t('detail.documents')} />
        {scholarship.documents.length ? (
          <Card style={styles.card} padded={false}>
            {scholarship.documents.map((doc, index) => (
              <View key={doc.id} style={[styles.listRow, index > 0 ? styles.listRowBorder : null]}>
                <View style={styles.listRowText}>
                  <Text style={styles.listRowTitle}>{doc.name}</Text>
                  {doc.description ? (
                    <Text style={styles.listRowSubtitle}>{doc.description}</Text>
                  ) : null}
                </View>
                <StatusBadge
                  label={t(
                    doc.isRequired ? 'detail.document_required' : 'detail.document_optional',
                  )}
                  tone={doc.isRequired ? 'info' : 'neutral'}
                />
              </View>
            ))}
          </Card>
        ) : (
          <EmptyState title={t('detail.no_documents')} />
        )}

        <SectionHeader title={t('detail.steps')} />
        {scholarship.steps.length ? (
          <Card style={styles.card}>
            {scholarship.steps.map((step) => (
              <View key={step.order} style={styles.stepRow}>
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
        {scholarship.timeline.length ? (
          <Card style={styles.card}>
            {scholarship.timeline.map((event) => (
              <View key={event.date} style={styles.timelineRow}>
                <Text style={styles.timelineDate}>{formatDate(event.date, locale)}</Text>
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
          <Text style={styles.listRowTitle}>{scholarship.source.name}</Text>
          <Text style={styles.listRowSubtitle}>{scholarship.source.country}</Text>
          <View style={styles.centerAction}>
            <Button
              label={t('detail.view_source')}
              variant="outline"
              onPress={() => {
                void Linking.openURL(scholarship.url);
              }}
              testID="detail-open-source"
            />
          </View>
        </Card>
      </ScrollView>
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
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textLight700,
  },
  benefitList: {
    marginTop: 12,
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
    width: 110,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary700,
  },
  centerAction: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
});
