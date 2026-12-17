import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  AdminDeleteButton,
  AdminGate,
  AdminSwitch,
  Button,
  Card,
  Chip,
  Input,
  Screen,
  StatusBadge,
} from '../../components';
import {
  useAdminScholarship,
  useAdminSources,
  useCreateScholarship,
  useDeleteScholarship,
  useSetScholarshipStale,
  useUpdateScholarship,
  useVerifyScholarship,
} from '../../api/admin';
import { ApiError } from '../../api/client';
import type {
  Funding,
  ScholarshipInput,
  ScholarshipLevel,
  ScholarshipStatus,
} from '../../api/types';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import { routeId } from '../../utils/routeId';
import type { RootStackParamList } from '../../navigation/types';
import { AdminDocumentsSection } from './AdminDocumentsSection';
import { AdminStepsSection } from './AdminStepsSection';
import { AdminTimelineSection } from './AdminTimelineSection';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type Route = RouteProp<RootStackParamList, 'AdminScholarshipEdit'>;

const LEVELS: ScholarshipLevel[] = ['s1', 's2', 's3'];
const FUNDING: Funding[] = ['fully', 'partial', 'unknown'];
const STATUSES: ScholarshipStatus[] = ['draft', 'open', 'closed', 'announced'];

/**
 * The API stores full UTC timestamps; the text field shows and edits the date
 * part. An unparseable value is passed through untouched so the API can return
 * a per-field error instead of the client throwing while building the body.
 */
const toISODate = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
};

const emptyForm: ScholarshipInput = {
  slug: '',
  name: '',
  provider: '',
  country: '',
  level: 's1',
  funding: 'unknown',
  status: 'draft',
  deadline_at: null,
  announced_at: null,
  duration: null,
  language: null,
  eligibility_summary: null,
  benefits: null,
  url: null,
  source_id: null,
};

export function AdminScholarshipEditScreen() {
  return (
    <AdminGate>
      <AdminScholarshipEditBody />
    </AdminGate>
  );
}

function AdminScholarshipEditBody() {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<Route>();
  // A deep link hands over a string id; in-app navigation hands over a number.
  const id = routeId(route.params?.id);

  useHeaderTitle(id ? t('admin.scholarships.edit_title') : t('admin.scholarships.add_title'));
  useDocumentMeta({
    title: id ? t('admin.scholarships.edit_title') : t('admin.scholarships.add_title'),
  });

  const scholarship = useAdminScholarship(id);
  const sources = useAdminSources();
  const createScholarship = useCreateScholarship();
  const updateScholarship = useUpdateScholarship();
  const verifyScholarship = useVerifyScholarship();
  const setScholarshipStale = useSetScholarshipStale();
  const deleteScholarship = useDeleteScholarship();

  const [form, setForm] = useState<ScholarshipInput>(emptyForm);
  const [loadedId, setLoadedId] = useState<number | null>(null);

  const existing = id ? scholarship.data : undefined;

  // Seed the form once the row arrives; the guard keeps a late response from
  // overwriting fields the admin has already edited.
  useEffect(() => {
    if (!existing || loadedId === existing.id) return;
    setForm({
      slug: existing.slug,
      name: existing.name,
      provider: existing.provider,
      country: existing.country,
      level: existing.level,
      funding: existing.funding,
      status: existing.status,
      deadline_at: existing.deadline_at ? existing.deadline_at.slice(0, 10) : null,
      announced_at: existing.announced_at ? existing.announced_at.slice(0, 10) : null,
      duration: existing.duration,
      language: existing.language,
      eligibility_summary: existing.eligibility_summary,
      benefits: existing.benefits,
      url: existing.url,
      source_id: existing.source_id ?? null,
    });
    setLoadedId(existing.id);
  }, [existing, loadedId]);

  const patch = (values: Partial<ScholarshipInput>) =>
    setForm((current) => ({ ...current, ...values }));

  const sourceList = React.useMemo(() => sources.data ?? [], [sources.data]);

  const sourceName = useMemo(() => {
    const map = new Map<number, string>();
    for (const source of sourceList) map.set(source.id, source.name);
    return (sourceID: number | null | undefined) =>
      sourceID == null ? t('admin.scholarships.no_source') : map.get(sourceID);
  }, [sourceList, t]);

  const error = createScholarship.error ?? updateScholarship.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;
  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const saving =
    createScholarship.isPending || updateScholarship.isPending || scholarship.isLoading;

  const onSave = () => {
    // Dates travel as text in the form; the body carries real timestamps.
    const payload = {
      ...form,
      deadline_at: toISODate(form.deadline_at),
      announced_at: toISODate(form.announced_at),
    };

    if (id) {
      updateScholarship.mutate({ id, patch: payload }, { onSuccess: () => navigation.goBack() });
    } else {
      createScholarship.mutate(payload, {
        // A new row needs its id before the nested sections can be edited.
        onSuccess: (created) => navigation.replace('AdminScholarshipEdit', { id: created.id }),
      });
    }
  };

  const staleFlag = existing?.stale_flag ?? false;
  const verified = Boolean(existing?.verified_at);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          {id && scholarship.isLoading ? (
            <Text style={styles.meta}>{t('common.loading')}</Text>
          ) : null}

          <Input
            label={t('admin.scholarships.field_slug')}
            value={form.slug}
            onChangeText={(slug) => patch({ slug })}
            errorText={fieldError('slug')}
            autoCapitalize="none"
            helperText={t('admin.scholarships.field_slug_hint')}
            testID="scholarship-slug"
          />
          <Input
            label={t('admin.scholarships.field_name')}
            value={form.name}
            onChangeText={(name) => patch({ name })}
            errorText={fieldError('name')}
            testID="scholarship-name"
          />
          <Input
            label={t('admin.scholarships.field_provider')}
            value={form.provider}
            onChangeText={(provider) => patch({ provider })}
            errorText={fieldError('provider')}
            testID="scholarship-provider"
          />
          <Input
            label={t('admin.scholarships.field_country')}
            value={form.country}
            onChangeText={(country) => patch({ country })}
            errorText={fieldError('country')}
            testID="scholarship-country"
          />

          <Text style={styles.fieldLabel}>{t('admin.scholarships.field_level')}</Text>
          <View style={styles.chipRow}>
            {LEVELS.map((level) => (
              <Chip
                key={level}
                label={t(`directory.level_${level}`)}
                active={form.level === level}
                onPress={() => patch({ level })}
                testID={`scholarship-level-${level}`}
              />
            ))}
          </View>

          <Text style={styles.fieldLabel}>{t('admin.scholarships.field_funding')}</Text>
          <View style={styles.chipRow}>
            {FUNDING.map((funding) => (
              <Chip
                key={funding}
                label={t(`detail.funding_${funding}`)}
                active={form.funding === funding}
                onPress={() => patch({ funding })}
                testID={`scholarship-funding-${funding}`}
              />
            ))}
          </View>

          <Text style={styles.fieldLabel}>{t('admin.scholarships.field_status')}</Text>
          <View style={styles.chipRow}>
            {STATUSES.map((status) => (
              <Chip
                key={status}
                label={t(`directory.status_${status}`)}
                active={form.status === status}
                onPress={() => patch({ status })}
                testID={`scholarship-status-${status}`}
              />
            ))}
          </View>

          <Input
            label={t('admin.scholarships.field_deadline')}
            value={form.deadline_at ?? ''}
            onChangeText={(value) => patch({ deadline_at: value || null })}
            errorText={fieldError('deadline_at')}
            helperText={t('admin.scholarships.field_date_hint')}
            autoCapitalize="none"
            testID="scholarship-deadline"
          />
          <Input
            label={t('admin.scholarships.field_announced')}
            value={form.announced_at ?? ''}
            onChangeText={(value) => patch({ announced_at: value || null })}
            errorText={fieldError('announced_at')}
            helperText={t('admin.scholarships.field_date_hint')}
            autoCapitalize="none"
            testID="scholarship-announced"
          />
          <Input
            label={t('admin.scholarships.field_duration')}
            value={form.duration ?? ''}
            onChangeText={(value) => patch({ duration: value || null })}
            errorText={fieldError('duration')}
            testID="scholarship-duration"
          />
          <Input
            label={t('admin.scholarships.field_language')}
            value={form.language ?? ''}
            onChangeText={(value) => patch({ language: value || null })}
            errorText={fieldError('language')}
            testID="scholarship-language"
          />
          <Input
            label={t('admin.scholarships.field_eligibility')}
            value={form.eligibility_summary ?? ''}
            onChangeText={(value) => patch({ eligibility_summary: value || null })}
            errorText={fieldError('eligibility_summary')}
            multiline
            testID="scholarship-eligibility"
          />
          <Input
            label={t('admin.scholarships.field_benefits')}
            value={form.benefits ?? ''}
            onChangeText={(value) => patch({ benefits: value || null })}
            errorText={fieldError('benefits')}
            multiline
            helperText={t('admin.scholarships.field_benefits_hint')}
            testID="scholarship-benefits"
          />
          <Input
            label={t('admin.scholarships.field_url')}
            value={form.url ?? ''}
            onChangeText={(value) => patch({ url: value || null })}
            errorText={fieldError('url')}
            autoCapitalize="none"
            keyboardType="url"
            testID="scholarship-url"
          />

          <Text style={styles.fieldLabel}>{t('admin.scholarships.field_source')}</Text>
          {sources.isLoading ? <Text style={styles.meta}>{t('common.loading')}</Text> : null}
          <View style={styles.chipRow}>
            <Chip
              label={t('admin.scholarships.no_source')}
              active={form.source_id === null}
              onPress={() => patch({ source_id: null })}
              testID="scholarship-source-none"
            />
            {sourceList.map((source) => (
              <Chip
                key={source.id}
                label={source.name}
                active={form.source_id === source.id}
                onPress={() => patch({ source_id: source.id })}
                testID={`scholarship-source-${source.id}`}
              />
            ))}
          </View>
          {fieldError('source_id') ? (
            <Text style={styles.errorText}>{fieldError('source_id')}</Text>
          ) : null}

          {error && !fieldErrors ? (
            <Text
              style={styles.errorText}
              testID="scholarship-form-error"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {t('admin.errors.save')}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <Button
              label={t('admin.form.save')}
              onPress={onSave}
              loading={saving}
              disabled={saving || (Boolean(id) && !existing)}
              testID="scholarship-save"
              block
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => navigation.goBack()}
              disabled={saving}
              testID="scholarship-cancel"
              block
            />
          </View>
        </Card>

        {id ? (
          <>
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>{t('admin.scholarships.publishing')}</Text>
              <View style={styles.publishingRow}>
                <StatusBadge
                  label={t(
                    verified ? 'admin.scholarships.verified' : 'admin.scholarships.unverified',
                  )}
                  tone={verified ? 'success' : 'neutral'}
                  testID="scholarship-verified"
                />
                <StatusBadge
                  label={t(staleFlag ? 'admin.scholarships.stale' : 'admin.scholarships.fresh')}
                  tone={staleFlag ? 'warning' : 'neutral'}
                  testID="scholarship-stale-state"
                />
              </View>

              <View style={styles.actions}>
                <Button
                  label={t('admin.scholarships.verify')}
                  variant="outline"
                  // The mutation invalidates the admin queries, so the badge
                  // flips without leaving the screen.
                  onPress={() => verifyScholarship.mutate(id)}
                  loading={verifyScholarship.isPending}
                  disabled={verifyScholarship.isPending || verified}
                  testID="scholarship-verify"
                  block
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleLabels}>
                  <Text style={styles.toggleLabel}>{t('admin.scholarships.stale_toggle')}</Text>
                  <Text style={styles.hint}>{t('admin.scholarships.stale_toggle_hint')}</Text>
                </View>
                <AdminSwitch
                  value={staleFlag}
                  onValueChange={(stale) => {
                    setScholarshipStale.mutate({ id, stale });
                  }}
                  disabled={setScholarshipStale.isPending || !existing}
                  testID="scholarship-stale"
                  accessibilityLabel={t('admin.scholarships.stale_toggle')}
                />
              </View>
              <Text style={styles.hint}>
                {t('admin.scholarships.source_value', {
                  name: sourceName(form.source_id),
                })}
              </Text>
            </Card>

            <AdminDocumentsSection scholarshipId={id} />
            <AdminStepsSection scholarshipId={id} />
            <AdminTimelineSection scholarshipId={id} />

            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>{t('admin.scholarships.danger_zone')}</Text>
              <Text style={styles.hint}>{t('admin.scholarships.danger_zone_hint')}</Text>
              <View style={styles.actions}>
                <AdminDeleteButton
                  testID="scholarship-delete"
                  loading={deleteScholarship.isPending}
                  onConfirm={() => {
                    deleteScholarship.mutate(id, { onSuccess: () => navigation.goBack() });
                  }}
                />
              </View>
            </Card>
          </>
        ) : null}
      </ScrollView>
    </Screen>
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
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  publishingRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  actions: {
    gap: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
  },
  toggleLabels: {
    flex: 1,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
  },
  hint: {
    marginTop: 8,
    fontSize: 13,
    color: colors.textLight500,
  },
  meta: {
    fontSize: 13,
    color: colors.textLight500,
  },
  errorText: {
    marginBottom: 12,
    fontSize: 13,
    color: colors.error600,
  },
});
