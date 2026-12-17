import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AdminDeleteButton, AdminSwitch, Button, Card, EmptyState, Input } from '../../components';
import {
  useCreateDocument,
  useDeleteDocument,
  useDocuments,
  useUpdateDocument,
} from '../../api/admin';
import { ApiError } from '../../api/client';
import type { DocumentInput } from '../../api/types';
import { colors } from '../../theme/tokens';

type Draft = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; id: number };

const emptyForm = {
  name: '',
  is_required: true,
  description: '',
  sort_order: '1',
};

/**
 * Document requirements of one scholarship. The section is rendered only after
 * the scholarship exists, because every nested row hangs off its id.
 */
export function AdminDocumentsSection({ scholarshipId }: { scholarshipId: number }) {
  const { t } = useTranslation();

  const documents = useDocuments(scholarshipId);
  const createDocument = useCreateDocument();
  const updateDocument = useUpdateDocument();
  const deleteDocument = useDeleteDocument();

  const [draft, setDraft] = useState<Draft>({ mode: 'closed' });
  const [form, setForm] = useState(emptyForm);

  const items = React.useMemo(() => documents.data ?? [], [documents.data]);

  // Seed the form when a row is edited; the guard keeps a slow list response
  // from overwriting what the admin just typed.
  useEffect(() => {
    if (draft.mode !== 'edit') return;
    const existing = items.find((item) => item.id === draft.id);
    if (!existing) return;
    setForm({
      name: existing.name,
      is_required: existing.is_required,
      description: existing.description ?? '',
      sort_order: String(existing.sort_order),
    });
  }, [draft, items]);

  const openCreate = () => {
    setForm({ ...emptyForm, sort_order: String(items.length + 1) });
    setDraft({ mode: 'create' });
  };

  const close = () => setDraft({ mode: 'closed' });

  const error = createDocument.error ?? updateDocument.error;
  const fieldErrors = error instanceof ApiError ? error.errors : undefined;
  const fieldError = (field: string) => fieldErrors?.[field]?.[0];

  const saving = createDocument.isPending || updateDocument.isPending;

  const onSave = () => {
    const input: DocumentInput = {
      name: form.name,
      is_required: form.is_required,
      description: form.description || null,
      sort_order: Number(form.sort_order) || 0,
    };

    if (draft.mode === 'edit') {
      updateDocument.mutate({ id: draft.id, input }, { onSuccess: close });
    } else {
      createDocument.mutate({ scholarshipId, input }, { onSuccess: close });
    }
  };

  return (
    <Card style={styles.card} padded={false}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('admin.sections.documents')}</Text>
        <Button
          label={t('admin.sections.add_document')}
          size="sm"
          variant="outline"
          onPress={openCreate}
          testID="document-add"
        />
      </View>

      {documents.isLoading ? (
        <EmptyState title={t('common.loading')} testID="documents-loading" />
      ) : documents.isError ? (
        <EmptyState
          title={t('common.error')}
          hint={t('admin.errors.load')}
          testID="documents-error"
        />
      ) : items.length === 0 && draft.mode === 'closed' ? (
        <EmptyState title={t('admin.sections.no_documents')} testID="documents-empty" />
      ) : null}

      {items.map((item) => (
        <View key={item.id} style={styles.row} testID={`document-${item.id}`}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{item.name}</Text>
            <Text style={styles.rowMeta}>
              {item.is_required ? t('detail.document_required') : t('detail.document_optional')}
              {' · '}
              {t('admin.sections.sort_order', { order: item.sort_order })}
            </Text>
            {item.description ? <Text style={styles.rowMeta}>{item.description}</Text> : null}
          </View>
          <Button
            label={t('admin.form.edit')}
            size="sm"
            variant="ghost"
            onPress={() => setDraft({ mode: 'edit', id: item.id })}
            testID={`document-edit-${item.id}`}
          />
          <AdminDeleteButton
            testID={`document-delete-${item.id}`}
            loading={deleteDocument.isPending && deleteDocument.variables === item.id}
            onConfirm={() => deleteDocument.mutate(item.id)}
          />
        </View>
      ))}

      {draft.mode !== 'closed' ? (
        <View style={styles.form}>
          <Input
            label={t('admin.sections.document_name')}
            value={form.name}
            onChangeText={(name) => setForm((current) => ({ ...current, name }))}
            errorText={fieldError('name')}
            testID="document-name"
          />
          <Input
            label={t('admin.sections.document_description')}
            value={form.description}
            onChangeText={(description) => setForm((current) => ({ ...current, description }))}
            errorText={fieldError('description')}
            multiline
            testID="document-description"
          />
          <Input
            label={t('admin.sections.sort_order_label')}
            value={form.sort_order}
            onChangeText={(sort_order) => setForm((current) => ({ ...current, sort_order }))}
            errorText={fieldError('sort_order')}
            keyboardType="number-pad"
            testID="document-sort-order"
          />

          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{t('admin.sections.document_required')}</Text>
            <AdminSwitch
              value={form.is_required}
              onValueChange={(is_required) => setForm((current) => ({ ...current, is_required }))}
              disabled={saving}
              testID="document-required"
              accessibilityLabel={t('admin.sections.document_required')}
            />
          </View>

          {error && !fieldErrors ? (
            <Text
              style={styles.errorText}
              testID="document-form-error"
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
              testID="document-save"
              block
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              onPress={close}
              disabled={saving}
              testID="document-cancel"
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
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight800,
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
