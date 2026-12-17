import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import { AdminGate, AdminListRow, Screen, StatusBadge } from '../../components';
import { usePendingReportCount } from '../../api/admin';
import { formatNumber } from '../../utils/format';
import { useLanguage } from '../../i18n/LanguageProvider';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/**
 * The admin console: one row per admin job. Reached from the profile screen,
 * which only shows its entry point to signed-in admins.
 */
export function AdminHomeScreen() {
  return (
    <AdminGate>
      <AdminHomeBody />
    </AdminGate>
  );
}

/**
 * The console body, rendered only once `AdminGate` has allowed the admin
 * through. Keeping it a child component means its queries never fire for a
 * visitor or a non-admin who reaches the route through a shared link.
 */
function AdminHomeBody() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const navigation = useNavigation<Navigation>();

  useHeaderTitle(t('admin.title'));
  useDocumentMeta({ title: t('admin.title'), description: t('admin.subtitle') });

  const pending = usePendingReportCount();
  const pendingCount = pending.data ?? 0;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.title')}</Text>
        <Text style={styles.subtitle}>{t('admin.subtitle')}</Text>
      </View>

      <AdminListRow
        title={t('admin.nav.scholarships')}
        subtitle={t('admin.nav.scholarships_hint')}
        onPress={() => navigation.navigate('AdminScholarships')}
        testID="admin-nav-scholarships"
      />
      <AdminListRow
        title={t('admin.nav.sources')}
        subtitle={t('admin.nav.sources_hint')}
        onPress={() => navigation.navigate('AdminSources')}
        testID="admin-nav-sources"
      />
      <AdminListRow
        title={t('admin.nav.scrape_runs')}
        subtitle={t('admin.nav.scrape_runs_hint')}
        onPress={() => navigation.navigate('AdminScrapeRuns')}
        testID="admin-nav-scrape-runs"
      />
      <AdminListRow
        title={t('admin.nav.reports')}
        subtitle={t('admin.nav.reports_hint')}
        trailing={
          pendingCount > 0 ? (
            <StatusBadge
              label={formatNumber(pendingCount, locale)}
              tone="info"
              testID="admin-nav-reports-badge"
            />
          ) : null
        }
        trailingLabel={
          pendingCount > 0 ? t('admin.nav.reports_badge', { count: pendingCount }) : undefined
        }
        onPress={() => navigation.navigate('AdminReports')}
        testID="admin-nav-reports"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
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
});
