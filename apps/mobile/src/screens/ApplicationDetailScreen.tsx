import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Screen,
  SectionHeader,
  StatusBadge,
  type BadgeTone,
} from '../components';
import { ApiError } from '../api/client';
import {
  useApplication,
  useApplicationDocuments,
  useRemoveDocumentUpload,
  useUpdateApplication,
  useUpdateDocument,
  useUploadDocument,
} from '../api/applications';
import type { ApplicationStatus, DocumentStatus } from '../api/types';
import { useLanguage } from '../i18n/LanguageProvider';
import { colors } from '../theme/tokens';
import { pickDocumentFile } from '../utils/pickDocument';
import { formatDate } from '../utils/format';
import { useDocumentMeta } from '../utils/useDocumentMeta';
import type { RootStackParamList } from '../navigation/types';

type DetailRoute = RouteProp<RootStackParamList, 'ApplicationDetail'>;

const APPLICATION_STATUSES: ApplicationStatus[] = [
  'researching',
  'documents',
  'ready',
  'submitted',
  'interview',
  'accepted',
  'rejected',
  'withdrawn',
];

const DOCUMENT_STATUSES: DocumentStatus[] = ['missing', 'draft', 'ready', 'uploaded'];

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg'];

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

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function ApplicationDetailScreen() {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const route = useRoute<DetailRoute>();
  const { id } = route.params;

  const { data: application, isLoading, isError, error, refetch } = useApplication(id);
  const { data: documents } = useApplicationDocuments(id);

  const [notes, setNotes] = useState(application?.notes ?? '');
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | undefined>(
    undefined,
  );
  const [uploadError, setUploadError] = useState<Record<number, string | undefined>>({});

  useEffect(() => {
    setNotes(application?.notes ?? '');
  }, [application?.notes]);

  const updateApplication = useUpdateApplication();
  const updateDocument = useUpdateDocument();
  const uploadDocument = useUploadDocument();
  const removeUpload = useRemoveDocumentUpload();

  const checklist = useMemo(
    () => [...(documents ?? [])].sort((a, b) => a.document_id - b.document_id),
    [documents],
  );

  const progress = application?.progress;
  const ready = progress ? progress.ready + progress.uploaded : 0;
  const percent = progress && progress.total > 0 ? Math.round((ready / progress.total) * 100) : 0;

  const applicationTitle = application?.scholarship.name ?? t('application_detail.title');
  const applicationDescription = application
    ? [application.scholarship.provider, application.scholarship.country]
        .filter(Boolean)
        .join(' · ')
    : t('application_detail.title');
  useDocumentMeta({ title: applicationTitle, description: applicationDescription });

  if (isLoading) {
    return (
      <Screen>
        <EmptyState title={t('common.loading')} testID="application-detail-loading" />
      </Screen>
    );
  }

  const isNotFound = isError && error instanceof ApiError && error.isNotFound;
  if (isNotFound) {
    return (
      <Screen>
        <EmptyState
          title={t('application_detail.not_found')}
          hint={t('application_detail.not_found_hint')}
          testID="application-detail-not-found"
        />
      </Screen>
    );
  }

  if (isError || !application) {
    return (
      <Screen>
        <EmptyState
          title={t('common.error')}
          hint={t('application_detail.error_hint')}
          testID="application-detail-error"
        />
        <View style={styles.centerAction}>
          <Button
            label={t('common.retry')}
            variant="outline"
            onPress={() => {
              void refetch();
            }}
            testID="application-detail-retry"
          />
        </View>
      </Screen>
    );
  }

  const scholarship = application.scholarship;

  const changeStatus = (status: ApplicationStatus) => {
    updateApplication.mutate(
      { id: application.id, patch: { status } },
      {
        onSuccess: () =>
          setNotice({ text: t('application_detail.status_updated'), tone: 'success' }),
        onError: () => setNotice({ text: t('common.error'), tone: 'error' }),
      },
    );
  };

  const saveNotes = () => {
    updateApplication.mutate(
      { id: application.id, patch: { notes } },
      {
        onSuccess: () => setNotice({ text: t('application_detail.notes_saved'), tone: 'success' }),
        onError: () => setNotice({ text: t('common.error'), tone: 'error' }),
      },
    );
  };

  const changeDocumentStatus = (documentId: number, status: DocumentStatus) => {
    updateDocument.mutate(
      { id: documentId, patch: { status } },
      {
        onError: () => setNotice({ text: t('common.error'), tone: 'error' }),
      },
    );
  };

  const onUpload = async (documentId: number) => {
    setUploadError((prev) => ({ ...prev, [documentId]: undefined }));
    let file: Awaited<ReturnType<typeof pickDocumentFile>>;
    try {
      file = await pickDocumentFile();
    } catch {
      setUploadError((prev) => ({
        ...prev,
        [documentId]: t('application_detail.upload_error'),
      }));
      return;
    }
    if (!file) return;

    const size = (file as { size?: number }).size;
    if (typeof size === 'number' && size > MAX_DOCUMENT_BYTES) {
      setUploadError((prev) => ({
        ...prev,
        [documentId]: t('application_detail.upload_too_large'),
      }));
      return;
    }

    const name = (file as { name?: string }).name ?? '';
    const extension = extensionOf(name);
    if (name && extension && !ALLOWED_EXTENSIONS.includes(extension)) {
      setUploadError((prev) => ({
        ...prev,
        [documentId]: t('application_detail.upload_invalid_type'),
      }));
      return;
    }

    uploadDocument.mutate(
      { id: documentId, file },
      {
        onError: (err) => {
          const message =
            err instanceof ApiError && err.status === 422
              ? (err.errors?.file?.[0] ?? err.message)
              : t('application_detail.upload_error');
          setUploadError((prev) => ({ ...prev, [documentId]: message }));
        },
      },
    );
  };

  const onRemoveUpload = (documentId: number) => {
    removeUpload.mutate(documentId, {
      onError: () => setNotice({ text: t('common.error'), tone: 'error' }),
    });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{scholarship.name}</Text>
            <Text style={styles.provider}>{scholarship.provider}</Text>
          </View>
          <StatusBadge
            label={t(`tracker.status_${application.status}`)}
            tone={statusTone[application.status]}
            testID="application-detail-status"
          />
        </View>

        {application.applied_at ? (
          <Text style={styles.meta}>
            {t('tracker.applied_at')}: {formatDate(application.applied_at, locale)}
          </Text>
        ) : null}

        <Card style={styles.card} testID="application-progress">
          <Text style={styles.label}>{t('application_detail.progress_label')}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {t('application_detail.documents_ready', { ready, total: progress?.total ?? 0 })}
          </Text>
        </Card>

        <SectionHeader title={t('application_detail.status_label')} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {APPLICATION_STATUSES.map((status) => (
            <Chip
              key={status}
              label={t(`tracker.status_${status}`)}
              active={application.status === status}
              onPress={() => changeStatus(status)}
              testID={`application-status-${status}`}
            />
          ))}
        </ScrollView>

        <SectionHeader title={t('application_detail.notes_label')} />
        <Card style={styles.card}>
          <Input
            label={t('application_detail.notes_label')}
            placeholder={t('application_detail.notes_placeholder')}
            value={notes}
            onChangeText={setNotes}
            multiline
            testID="application-notes"
          />
          <View style={styles.actionRow}>
            <Button
              label={t('application_detail.notes_save')}
              onPress={() => {
                void saveNotes();
              }}
              loading={updateApplication.isPending}
              testID="application-notes-save"
            />
          </View>
        </Card>

        <SectionHeader title={t('application_detail.documents_label')} />
        {checklist.length ? (
          <Card style={styles.card} padded={false}>
            {checklist.map((doc, index) => {
              const docError = uploadError[doc.id];
              return (
                <View
                  key={doc.id}
                  style={[styles.documentRow, index > 0 ? styles.listRowBorder : null]}
                  testID={`application-document-${doc.id}`}
                >
                  <View style={styles.documentHeader}>
                    <View style={styles.documentText}>
                      <Text style={styles.documentName}>{doc.name}</Text>
                      {doc.description ? (
                        <Text style={styles.documentDescription}>{doc.description}</Text>
                      ) : null}
                    </View>
                    <StatusBadge
                      label={t(
                        doc.is_required ? 'detail.document_required' : 'detail.document_optional',
                      )}
                      tone={doc.is_required ? 'info' : 'neutral'}
                    />
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {DOCUMENT_STATUSES.map((status) => (
                      <Chip
                        key={status}
                        label={t(`documents.status_${status}`)}
                        active={doc.status === status}
                        onPress={() => changeDocumentStatus(doc.id, status)}
                        testID={`document-status-${doc.id}-${status}`}
                      />
                    ))}
                  </ScrollView>

                  <View style={styles.documentActions}>
                    <Button
                      label={
                        doc.file_path
                          ? t('application_detail.replace_upload')
                          : t('application_detail.upload')
                      }
                      variant="outline"
                      size="md"
                      loading={uploadDocument.isPending}
                      disabled={uploadDocument.isPending}
                      onPress={() => {
                        void onUpload(doc.id);
                      }}
                      testID={`document-upload-${doc.id}`}
                    />
                    {doc.file_path ? (
                      <Button
                        label={t('application_detail.remove_upload')}
                        variant="ghost"
                        size="md"
                        onPress={() => onRemoveUpload(doc.id)}
                        testID={`document-remove-${doc.id}`}
                      />
                    ) : null}
                  </View>

                  {docError ? (
                    <Text style={styles.errorText} testID={`document-upload-error-${doc.id}`}>
                      {docError}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </Card>
        ) : (
          <EmptyState title={t('application_detail.no_documents')} />
        )}

        {notice ? (
          <Text
            style={[
              styles.notice,
              notice.tone === 'error' ? styles.noticeError : styles.noticeSuccess,
            ]}
            testID="application-notice"
            accessibilityLiveRegion="polite"
          >
            {notice.text}
          </Text>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  meta: {
    marginTop: 4,
    fontSize: 13,
    color: colors.textLight500,
  },
  card: {
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  progressTrack: {
    marginTop: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.backgroundLight100,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.primary600,
  },
  progressText: {
    marginTop: 6,
    fontSize: 13,
    color: colors.textLight600,
  },
  chipRow: {
    paddingVertical: 4,
  },
  actionRow: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  documentRow: {
    padding: 16,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight200,
  },
  documentHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  documentText: {
    flex: 1,
  },
  documentName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textLight900,
  },
  documentDescription: {
    marginTop: 2,
    fontSize: 13,
    color: colors.textLight500,
  },
  documentActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.error600,
  },
  notice: {
    marginTop: 12,
    fontSize: 13,
  },
  noticeSuccess: {
    color: colors.success700,
  },
  noticeError: {
    color: colors.error600,
  },
  centerAction: {
    alignSelf: 'center',
    marginTop: 8,
  },
});
