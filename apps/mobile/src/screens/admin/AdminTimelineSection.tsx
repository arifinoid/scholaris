import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AdminDeleteButton, Button, Card, EmptyState, Input } from '../../components';
import {
  useCreateTimelineEvent,
  useDeleteTimelineEvent,
  useTimelineEvents,
  useUpdateTimelineEvent,
} from '../../api/admin';
import { ApiError } from '../../api/client';
import type { TimelineEventInput } from '../../api/types';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors } from '../../theme/tokens';
import { formatDate } from '../../utils/format';

type Draft = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; id: number };

const emptyForm = {
  event_date: '',
  label: '',
  description: '',
};

/** Dated milestones shown on the scholarship detail page. */
export function AdminTimelineSection({ scholarshipId }: { scholarshipId: number }) {
  const { t } = useTranslation();
  const { locale } = useLanguage();

  const events = useTimelineEvents(scholarshipId);
  const createTimelineEvent = useCreateTimelineEvent();
  const updateTimelineEvent = useUpdateTimelineEvent();
  const deleteTimelineEvent = useDeleteTimelineEvent();

  const [draft, setDraft] = useState<Draft>({ mode: 'closed' });
  const [form, setForm] = useState(emptyForm);

  const items = React.useMemo(() => events.data ?? [], [events.data]);

  useEffect(() => {
    if (draft.mode !== 'edit') return;
    const existing = items.find((item) => item.id === draft.id);
    if (!existing) return;
    setForm({
      // The API stores a full timestamp; the input keeps the date part.
      event_date: existing.event_date ? existing.event_date.slice(0, 10) : '',
      label: existing.label,
      description: existing.description ?? '',
    });
  }, [draft, items]);

  const openCreate = () => {
    setForm(emptyForm);
    setDraft({ mode: 'create' });
  };

  const close = () => setDraft({ mode: 'closed' });

  const error = createTimelineEvent.error ?? updateTimelineEvent.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;
  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const saving = createTimelineEvent.isPending || updateTimelineEvent.isPending;

  const onSave = () => {
    const input: TimelineEventInput = {
      label: form.label,
      description: form.description || null,
      event_date: form.event_date ? new Date(form.event_date).toISOString() : null,
    };

    if (draft.mode === 'edit') {
      updateTimelineEvent.mutate({ id: draft.id, input }, { onSuccess: close });
    } else {
      createTimelineEvent.mutate({ scholarshipId, input }, { onSuccess: close });
    }
  };

  return (
    <Card style={styles.card} padded={false}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.sections.timeline')}</Text>
        <Button
          label={t('admin.sections.add_event')}
          size="sm"
          variant="outline"
          onPress={openCreate}
          testID="timeline-add"
        />
      </View>

      {events.isLoading ? (
        <EmptyState title={t('common.loading')} testID="timeline-loading" />
      ) : events.isError ? (
        <EmptyState
          title={t('common.error')}
          hint={t('admin.errors.load')}
          testID="timeline-error"
        />
      ) : items.length === 0 && draft.mode === 'closed' ? (
        <EmptyState title={t('admin.sections.no_events')} testID="timeline-empty" />
      ) : null}

      {items.map((item) => (
        <View key={item.id} style={styles.row} testID={`timeline-${item.id}`}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{item.label}</Text>
            <Text style={styles.rowMeta}>
              {item.event_date
                ? formatDate(item.event_date, locale, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : t('admin.sections.no_date')}
            </Text>
            {item.description ? <Text style={styles.rowMeta}>{item.description}</Text> : null}
          </View>
          <Button
            label={t('admin.form.edit')}
            size="sm"
            variant="ghost"
            onPress={() => setDraft({ mode: 'edit', id: item.id })}
            testID={`timeline-edit-${item.id}`}
          />
          <AdminDeleteButton
            testID={`timeline-delete-${item.id}`}
            loading={deleteTimelineEvent.isPending && deleteTimelineEvent.variables === item.id}
            onConfirm={() => deleteTimelineEvent.mutate(item.id)}
          />
        </View>
      ))}

      {draft.mode !== 'closed' ? (
        <View style={styles.form}>
          <Input
            label={t('admin.sections.event_label')}
            value={form.label}
            onChangeText={(label) => setForm((current) => ({ ...current, label }))}
            errorText={fieldError('label')}
            testID="timeline-label"
          />
          <Input
            label={t('admin.sections.event_date')}
            value={form.event_date}
            onChangeText={(event_date) => setForm((current) => ({ ...current, event_date }))}
            errorText={fieldError('event_date')}
            helperText={t('admin.sections.event_date_hint')}
            autoCapitalize="none"
            testID="timeline-event-date"
          />
          <Input
            label={t('admin.sections.event_description')}
            value={form.description}
            onChangeText={(description) => setForm((current) => ({ ...current, description }))}
            errorText={fieldError('description')}
            multiline
            testID="timeline-description"
          />

          {error && !fieldErrors ? (
            <Text
              style={styles.errorText}
              testID="timeline-form-error"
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
              disabled={saving}
              testID="timeline-save"
              block
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={close}
              disabled={saving}
              testID="timeline-cancel"
              block
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textLight900,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderLight200,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
  },
  rowMeta: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textLight500,
  },
  form: {
    marginTop: 12,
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
