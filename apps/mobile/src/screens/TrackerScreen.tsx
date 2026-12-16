import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Screen, StatusBadge, type BadgeTone } from '../components';
import { useApplications } from '../api/applications';
import { useScholarships } from '../api/scholarships';
import type { ApplicationStatus, UserApplication } from '../data/applications';
import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { formatDate } from '../utils/format';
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

  const { data: applications, isLoading } = useApplications();
  const { data: scholarships } = useScholarships({ sort: 'deadline' });

  const bySlug = new Map(
    (scholarships?.pages ?? []).flatMap((page) => page.data).map((item) => [item.slug, item]),
  );

  const rows: Array<{ application: UserApplication; scholarshipName: string; slug: string }> = (
    applications ?? []
  ).map((application) => {
    const scholarship = bySlug.get(application.scholarshipSlug);
    return {
      application,
      scholarshipName: scholarship?.name ?? application.scholarshipSlug,
      slug: application.scholarshipSlug,
    };
  });

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('tracker.title')}</Text>
        <Text style={styles.subtitle}>{t('tracker.subtitle')}</Text>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.application.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          isLoading ? (
            <EmptyState title={t('common.loading')} />
          ) : (
            <EmptyState title={t('tracker.empty')} hint={t('tracker.empty_hint')} />
          )
        }
        renderItem={({ item }) => {
          const { application } = item;
          const statuses = Object.values(application.documentStatuses);
          const ready = statuses.filter((s) => s === 'ready' || s === 'uploaded').length;
          return (
            <Card
              onPress={() => navigation.navigate('Detail', { slug: item.slug })}
              style={styles.card}
              testID={`application-${item.slug}`}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.scholarshipName}</Text>
                <StatusBadge
                  label={t(`tracker.status_${application.status}`)}
                  tone={statusTone[application.status]}
                />
              </View>
              <Text style={styles.progress}>
                {t('tracker.progress')}:{' '}
                {t('tracker.documents_ready', { ready, total: statuses.length })}
              </Text>
              {application.appliedAt ? (
                <Text style={styles.meta}>
                  {t('tracker.applied_at')}: {formatDate(application.appliedAt, locale)}
                </Text>
              ) : null}
              {application.notes ? (
                <Text style={styles.notes}>
                  {t('tracker.notes')}: {application.notes}
                </Text>
              ) : null}
            </Card>
          );
        }}
        ListFooterComponent={
          rows.length ? (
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
});
