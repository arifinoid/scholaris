import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  AdminDeleteButton,
  AdminGate,
  Button,
  Card,
  EmptyState,
  Screen,
  StatusBadge,
} from '../../components';
import { useAdminSources, useDeleteSource, useRunSource } from '../../api/admin';
import type { SourceHealthStatus } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const healthTone: Record<SourceHealthStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  healthy: 'success',
  degraded: 'warning',
  down: 'danger',
  unknown: 'neutral',
};

export function AdminSourcesScreen() {
  return (
    <AdminGate>
      <AdminSourcesBody />
    </AdminGate>
  );
}

function AdminSourcesBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useHeaderTitle(t('admin.sources.title'));
  useDocumentMeta({ title: t('admin.sources.title'), description: t('admin.sources.subtitle') });

  const sources = useAdminSources();
  const runSource = useRunSource();
  const deleteSource = useDeleteSource();

  const items = sources.data ?? [];

  const onRun = (id: number) => {
    runSource.mutate(id, {
      onSuccess: (run) => navigation.navigate('AdminScrapeRunDetail', { id: run.id }),
    });
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.sources.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.sources.subtitle')}</Text>
        <View style={styles.actionRow}>
          <Button
            label={t('admin.sources.add')}
            onPress={() => navigation.navigate('AdminSourceEdit', {})}
            testID="source-add"
          />
        </View>
      </View>

      {runSource.isError || deleteSource.isError ? (
        <Text
          style={styles.errorText}
          testID="sources-error"
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {t('admin.errors.action_failed')}
        </Text>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshing={sources.isFetching && !sources.isLoading}
        onRefresh={() => {
          void sources.refetch();
        }}
        ListEmptyComponent={
          sources.isLoading ? (
            <EmptyState title={t('common.loading')} testID="sources-loading" />
          ) : sources.isError ? (
            <View>
              <EmptyState
                title={t('common.error')}
                hint={t('admin.errors.load')}
                testID="sources-load-error"
              />
              <View style={styles.centerAction}>
                <Button
                  label={t('common.retry')}
                  variant="outline"
                  onPress={() => {
                    void sources.refetch();
                  }}
                  testID="sources-retry"
                />
              </View>
            </View>
          ) : (
            <EmptyState title={t('admin.sources.empty')} testID="sources-empty" />
          )
        }
        renderItem={({ item }) => (
          <Card style={styles.card} testID={`source-${item.id}`}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <StatusBadge
                label={t(`admin.sources.health_${item.health_status}`)}
                tone={healthTone[item.health_status]}
                testID={`source-health-${item.id}`}
              />
            </View>
            <Text style={styles.cardMeta}>
              {item.country} · {item.scraper_key}
            </Text>
            <Text style={styles.cardMeta}>
              {t('admin.sources.interval', { minutes: item.scrape_interval_minutes })}
            </Text>
            {item.last_scraped_at ? (
              <Text style={styles.cardMeta}>
                {t('admin.sources.last_run')}:{' '}
                {formatDate(item.last_scraped_at, locale, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            ) : null}
            <View style={styles.badges}>
              <StatusBadge
                label={t(item.is_active ? 'admin.sources.active' : 'admin.sources.inactive')}
                tone={item.is_active ? 'info' : 'neutral'}
              />
            </View>
            <View style={styles.actions}>
              <Button
                label={t('admin.sources.run')}
                size="sm"
                loading={runSource.isPending && runSource.variables === item.id}
                onPress={() => onRun(item.id)}
                testID={`source-run-${item.id}`}
              />
              <Button
                label={t('admin.form.edit')}
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('AdminSourceEdit', { id: item.id })}
                testID={`source-edit-${item.id}`}
              />
              <AdminDeleteButton
                testID={`source-delete-${item.id}`}
                loading={deleteSource.isPending && deleteSource.variables === item.id}
                onConfirm={() => {
                  deleteSource.mutate(item.id);
                }}
              />
            </View>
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
  cardMeta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  badges: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 8,
  },
  actions: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: {
    marginHorizontal: 16,
    marginBottom: 4,
    fontSize: 13,
    color: colors.error600,
  },
});
