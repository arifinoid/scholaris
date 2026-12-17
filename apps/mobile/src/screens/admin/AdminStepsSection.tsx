import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AdminDeleteButton, Button, Card, EmptyState, Input } from '../../components';
import { useCreateStep, useDeleteStep, useSteps, useUpdateStep } from '../../api/admin';
import { ApiError } from '../../api/client';
import type { StepInput } from '../../api/types';
import { colors } from '../../theme/tokens';

type Draft = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; id: number };

const emptyForm = {
  order: '1',
  title: '',
  description: '',
  offset_days: '0',
};

/** Application steps of one scholarship, in the order the reader sees them. */
export function AdminStepsSection({ scholarshipId }: { scholarshipId: number }) {
  const { t } = useTranslation();

  const steps = useSteps(scholarshipId);
  const createStep = useCreateStep();
  const updateStep = useUpdateStep();
  const deleteStep = useDeleteStep();

  const [draft, setDraft] = useState<Draft>({ mode: 'closed' });
  const [form, setForm] = useState(emptyForm);

  const items = React.useMemo(() => steps.data ?? [], [steps.data]);

  useEffect(() => {
    if (draft.mode !== 'edit') return;
    const existing = items.find((item) => item.id === draft.id);
    if (!existing) return;
    setForm({
      order: String(existing.order),
      title: existing.title,
      description: existing.description ?? '',
      offset_days: String(existing.offset_days),
    });
  }, [draft, items]);

  const openCreate = () => {
    setForm({ ...emptyForm, order: String(items.length + 1) });
    setDraft({ mode: 'create' });
  };

  const close = () => setDraft({ mode: 'closed' });

  const error = createStep.error ?? updateStep.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;
  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const saving = createStep.isPending || updateStep.isPending;

  const onSave = () => {
    const input: StepInput = {
      order: Number(form.order) || 0,
      title: form.title,
      description: form.description || null,
      offset_days: Number(form.offset_days) || 0,
    };

    if (draft.mode === 'edit') {
      updateStep.mutate({ id: draft.id, input }, { onSuccess: close });
    } else {
      createStep.mutate({ scholarshipId, input }, { onSuccess: close });
    }
  };

  return (
    <Card style={styles.card} padded={false}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.sections.steps')}</Text>
        <Button
          label={t('admin.sections.add_step')}
          size="sm"
          variant="outline"
          onPress={openCreate}
          testID="step-add"
        />
      </View>

      {steps.isLoading ? (
        <EmptyState title={t('common.loading')} testID="steps-loading" />
      ) : steps.isError ? (
        <EmptyState title={t('common.error')} hint={t('admin.errors.load')} testID="steps-error" />
      ) : items.length === 0 && draft.mode === 'closed' ? (
        <EmptyState title={t('admin.sections.no_steps')} testID="steps-empty" />
      ) : null}

      {items.map((item) => (
        <View key={item.id} style={styles.row} testID={`step-${item.id}`}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>
              {item.order}. {item.title}
            </Text>
            <Text style={styles.rowMeta}>
              {t('admin.sections.offset_days', { days: item.offset_days })}
            </Text>
            {item.description ? <Text style={styles.rowMeta}>{item.description}</Text> : null}
          </View>
          <Button
            label={t('admin.form.edit')}
            size="sm"
            variant="ghost"
            onPress={() => setDraft({ mode: 'edit', id: item.id })}
            testID={`step-edit-${item.id}`}
          />
          <AdminDeleteButton
            testID={`step-delete-${item.id}`}
            loading={deleteStep.isPending && deleteStep.variables === item.id}
            onConfirm={() => deleteStep.mutate(item.id)}
          />
        </View>
      ))}

      {draft.mode !== 'closed' ? (
        <View style={styles.form}>
          <Input
            label={t('admin.sections.step_order')}
            value={form.order}
            onChangeText={(order) => setForm((current) => ({ ...current, order }))}
            errorText={fieldError('order')}
            keyboardType="number-pad"
            testID="step-order"
          />
          <Input
            label={t('admin.sections.step_title')}
            value={form.title}
            onChangeText={(title) => setForm((current) => ({ ...current, title }))}
            errorText={fieldError('title')}
            testID="step-title"
          />
          <Input
            label={t('admin.sections.step_description')}
            value={form.description}
            onChangeText={(description) => setForm((current) => ({ ...current, description }))}
            errorText={fieldError('description')}
            multiline
            testID="step-description"
          />
          <Input
            label={t('admin.sections.step_offset_days')}
            value={form.offset_days}
            onChangeText={(offset_days) => setForm((current) => ({ ...current, offset_days }))}
            errorText={fieldError('offset_days')}
            helperText={t('admin.sections.step_offset_hint')}
            keyboardType="number-pad"
            testID="step-offset-days"
          />

          {error && !fieldErrors ? (
            <Text
              style={styles.errorText}
              testID="step-form-error"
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
              testID="step-save"
              block
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={close}
              disabled={saving}
              testID="step-cancel"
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
