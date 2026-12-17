import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';

import {
  AdminGate,
  AdminSwitch,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Screen,
} from '../../components';
import { useAdminSources, useCreateSource, useUpdateSource } from '../../api/admin';
import { ApiError } from '../../api/client';
import type { SourceHealthStatus, SourceInput } from '../../api/types';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
import { routeId } from '../../utils/routeId';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

/** The adapter keys the backend scraper registry knows about. */
const SCRAPER_KEYS = [
  'stipendium-hungaricum',
  'australia-awards',
  'study-in-korea',
  'turkiye-burslari',
] as const;

const HEALTH_STATUSES: SourceHealthStatus[] = ['unknown', 'healthy', 'degraded', 'down'];

const emptyForm: SourceInput = {
  name: '',
  url: '',
  country: '',
  scraper_key: '',
  health_status: 'unknown',
  scrape_interval_minutes: 1440,
  is_active: true,
};

export function AdminSourceEditScreen() {
  return (
    <AdminGate>
      <AdminSourceEditBody />
    </AdminGate>
  );
}

function AdminSourceEditBody() {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const route = useRoute<RouteProp<RootStackParamList, 'AdminSourceEdit'>>();
  // A deep link hands over a string id; in-app navigation hands over a number.
  const id = routeId(route.params?.id);

  useHeaderTitle(id ? t('admin.sources.edit_title') : t('admin.sources.add_title'));

  const sources = useAdminSources();
  const createSource = useCreateSource();
  const updateSource = useUpdateSource();

  const existing = useMemo(
    () => (id ? sources.data?.find((source) => source.id === id) : undefined),
    [sources.data, id],
  );

  const [form, setForm] = useState<SourceInput>(emptyForm);
  const [loadedId, setLoadedId] = useState<number | null>(null);
  // Held as text so the field can be emptied; the payload is parsed on save.
  const [intervalText, setIntervalText] = useState(String(emptyForm.scrape_interval_minutes));

  // Seed the form once the source arrives; an edit never overwrites what the
  // admin has already typed.
  useEffect(() => {
    if (!existing || loadedId === existing.id) return;
    setForm({
      name: existing.name,
      url: existing.url,
      country: existing.country,
      scraper_key: existing.scraper_key,
      health_status: existing.health_status,
      scrape_interval_minutes: existing.scrape_interval_minutes,
      is_active: existing.is_active,
    });
    setIntervalText(String(existing.scrape_interval_minutes));
    setLoadedId(existing.id);
  }, [existing, loadedId]);

  const patch = (values: Partial<SourceInput>) => setForm((current) => ({ ...current, ...values }));

  const error = createSource.error ?? updateSource.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;

  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const minutesError = fieldError('scrape_interval_minutes');

  const onSave = () => {
    const minutes = Number(intervalText);
    const payload: SourceInput = {
      ...form,
      // An unparseable value becomes 0 so the API rejects it with a field error
      // instead of the client sending `null` and hiding the mistake.
      scrape_interval_minutes: Number.isFinite(minutes) ? minutes : 0,
    };
    // The create and update hooks have different variable shapes, so they are
    // called explicitly rather than through a shared union-typed reference.
    if (id) {
      updateSource.mutate({ id, input: payload }, { onSuccess: () => navigation.goBack() });
    } else {
      createSource.mutate(payload, { onSuccess: () => navigation.goBack() });
    }
  };

  const saving = createSource.isPending || updateSource.isPending;

  // An edit is only editable once its row has arrived; a deep link must not
  // leave the admin staring at an empty form with a disabled Save button.
  if (id && sources.isLoading) {
    return (
      <Screen>
        <EmptyState title={t('common.loading')} testID="source-edit-loading" />
      </Screen>
    );
  }

  if (id && sources.isError) {
    return (
      <Screen>
        <View>
          <EmptyState
            title={t('common.error')}
            hint={t('admin.errors.load')}
            testID="source-edit-error"
          />
          <View style={styles.centerAction}>
            <Button
              label={t('common.retry')}
              variant="outline"
              onPress={() => {
                void sources.refetch();
              }}
              testID="source-edit-retry"
            />
          </View>
        </View>
      </Screen>
    );
  }

  if (id && !existing) {
    return (
      <Screen>
        <EmptyState
          title={t('admin.sources.not_found')}
          hint={t('admin.sources.not_found_hint')}
          testID="source-edit-not-found"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Input
            label={t('admin.sources.field_name')}
            value={form.name}
            onChangeText={(name) => patch({ name })}
            errorText={fieldError('name')}
            testID="source-name"
          />
          <Input
            label={t('admin.sources.field_url')}
            value={form.url}
            onChangeText={(url) => patch({ url })}
            errorText={fieldError('url')}
            helperText={t('admin.sources.field_url_hint')}
            autoCapitalize="none"
            keyboardType="url"
            testID="source-url"
          />
          <Input
            label={t('admin.sources.field_country')}
            value={form.country}
            onChangeText={(country) => patch({ country })}
            errorText={fieldError('country')}
            testID="source-country"
          />
          <Input
            label={t('admin.sources.field_scraper_key')}
            value={form.scraper_key}
            onChangeText={(scraper_key) => patch({ scraper_key })}
            errorText={fieldError('scraper_key')}
            helperText={t('admin.sources.field_scraper_key_hint')}
            autoCapitalize="none"
            testID="source-scraper-key"
          />

          <View style={styles.keyRow}>
            {SCRAPER_KEYS.map((key) => (
              <Chip
                key={key}
                label={key}
                active={form.scraper_key === key}
                onPress={() => patch({ scraper_key: key })}
                testID={`source-key-${key}`}
              />
            ))}
          </View>

          <Input
            label={t('admin.sources.field_interval')}
            value={intervalText}
            onChangeText={setIntervalText}
            errorText={minutesError}
            helperText={t('admin.sources.field_interval_hint')}
            keyboardType="number-pad"
            testID="source-interval"
          />

          <Text style={styles.fieldLabel}>{t('admin.sources.field_health')}</Text>
          <View style={styles.keyRow}>
            {HEALTH_STATUSES.map((status) => (
              <Chip
                key={status}
                label={t(`admin.sources.health_${status}`)}
                active={form.health_status === status}
                onPress={() => patch({ health_status: status })}
                testID={`source-health-${status}`}
              />
            ))}
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleLabels}>
              <Text style={styles.fieldLabel}>{t('admin.sources.field_active')}</Text>
              <Text style={styles.fieldHint}>{t('admin.sources.field_active_hint')}</Text>
            </View>
            <AdminSwitch
              value={form.is_active}
              onValueChange={(is_active) => patch({ is_active })}
              disabled={saving}
              testID="source-active"
              accessibilityLabel={t('admin.sources.field_active')}
            />
          </View>

          {error && !fieldErrors ? (
            <Text
              style={styles.errorText}
              testID="source-form-error"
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
              testID="source-save"
              block
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={() => navigation.goBack()}
              disabled={saving}
              testID="source-cancel"
              block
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
  card: {
    padding: 16,
  },
  fieldLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
    marginBottom: 8,
  },
  fieldHint: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  keyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  toggleLabels: {
    flex: 1,
  },
  actions: {
    gap: 8,
  },
  centerAction: {
    alignSelf: 'center',
  },
  errorText: {
    marginBottom: 12,
    fontSize: 13,
    color: colors.error600,
  },
});
