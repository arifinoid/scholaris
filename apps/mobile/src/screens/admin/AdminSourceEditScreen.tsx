import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Switch as GluestackSwitch } from '@gluestack-ui/themed';

import { AdminGate, Button, Card, Chip, Input, Screen } from '../../components';
import { useAdminSources, useCreateSource, useUpdateSource } from '../../api/admin';
import { ApiError } from '../../api/client';
import type { SourceHealthStatus, SourceInput } from '../../api/types';
import { useHeaderTitle } from '../../navigation/useHeaderTitle';
import { colors } from '../../theme/tokens';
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

const StyledSwitch = GluestackSwitch as unknown as React.ComponentType<{
  value?: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}>;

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
  const id = route.params?.id;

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
    setLoadedId(existing.id);
  }, [existing, loadedId]);

  const patch = (values: Partial<SourceInput>) => setForm((current) => ({ ...current, ...values }));

  const error = createSource.error ?? updateSource.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;

  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const minutesText = String(form.scrape_interval_minutes ?? '');
  const minutesError = fieldError('scrape_interval_minutes');

  const onSave = () => {
    const payload: SourceInput = {
      ...form,
      scrape_interval_minutes: Number(minutesText),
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

          {form.scraper_key.length === 0 ? null : (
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
          )}

          <Input
            label={t('admin.sources.field_interval')}
            value={minutesText}
            onChangeText={(value) =>
              patch({ scrape_interval_minutes: Number.isNaN(Number(value)) ? 0 : Number(value) })
            }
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
            <StyledSwitch
              value={form.is_active}
              onValueChange={(is_active) => patch({ is_active })}
              disabled={saving}
              testID="source-active"
              accessibilityLabel={t('admin.sources.field_active')}
            />
          </View>

          {error && !fieldErrors ? (
            <Text style={styles.errorText} testID="source-form-error">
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
  errorText: {
    marginBottom: 12,
    fontSize: 13,
    color: colors.error600,
  },
});
