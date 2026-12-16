import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ApiError } from '../api/client';
import { REPORT_FIELDS, useReportScholarship } from '../api/reports';
import type { CorrectionReportField } from '../api/types';
import { colors } from '../theme/tokens';
import { Button } from './Button';
import { Chip } from './Chip';
import { Input } from './Input';

/** Mirrors the API rules: message is required, 10–2000 characters. */
const MIN_MESSAGE_LENGTH = 10;
const MAX_MESSAGE_LENGTH = 2000;

export interface ReportIssueModalProps {
  visible: boolean;
  scholarshipId: number;
  isAuthenticated: boolean;
  onClose: () => void;
  /** Called when a guest submits or the API answers 401. */
  onRequireLogin: () => void;
}

/**
 * Modal form for reporting a wrong scholarship field. Guests may fill it in but
 * are routed to login on submit; the API still answers 401 as a fallback (for
 * expired tokens), which is handled the same way.
 */
export function ReportIssueModal({
  visible,
  scholarshipId,
  isAuthenticated,
  onClose,
  onRequireLogin,
}: ReportIssueModalProps) {
  const { t } = useTranslation();
  const reportScholarship = useReportScholarship();

  const [field, setField] = useState<CorrectionReportField | null>(null);
  const [message, setMessage] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [messageError, setMessageError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);

  // The dialog is named by its title; on submit the focused button unmounts,
  // so move focus to the success message instead of dropping it to the body.
  const titleId = React.useId();
  const successRef = React.useRef<React.ComponentRef<typeof View> | null>(null);

  useEffect(() => {
    if (submitted) {
      successRef.current?.focus();
    }
  }, [submitted]);

  // Re-open with a clean form so one report never leaks into the next.
  useEffect(() => {
    if (visible) {
      setField(null);
      setMessage('');
      setFieldError(undefined);
      setMessageError(undefined);
      setFormError(undefined);
      setSubmitted(false);
    }
  }, [visible]);

  const selectField = (value: CorrectionReportField) => {
    setField(value);
    setFieldError(undefined);
  };

  const submit = () => {
    setFormError(undefined);
    const trimmed = message.trim();
    const nextFieldError = field ? undefined : t('report.field_required');
    let nextMessageError: string | undefined;
    if (!trimmed) {
      nextMessageError = t('report.message_required');
    } else if (trimmed.length < MIN_MESSAGE_LENGTH) {
      nextMessageError = t('report.message_too_short');
    } else if (trimmed.length > MAX_MESSAGE_LENGTH) {
      nextMessageError = t('report.message_too_long');
    }

    setFieldError(nextFieldError);
    setMessageError(nextMessageError);
    if (!field || nextMessageError) return;

    if (!isAuthenticated) {
      onClose();
      onRequireLogin();
      return;
    }

    reportScholarship.mutate(
      { scholarshipId, field, message: trimmed },
      {
        onSuccess: () => setSubmitted(true),
        onError: (err) => {
          if (err instanceof ApiError && err.status === 401) {
            onClose();
            onRequireLogin();
            return;
          }
          if (err instanceof ApiError && err.status === 409) {
            setFormError(t('report.duplicate'));
            return;
          }
          if (err instanceof ApiError && err.status === 422) {
            const serverField = err.errors?.field?.[0];
            const serverMessage = err.errors?.message?.[0];
            setFieldError(serverField);
            setMessageError(serverMessage);
            setFormError(serverField || serverMessage ? undefined : err.message);
            return;
          }
          if (err instanceof ApiError && err.status === 404) {
            setFormError(t('report.not_found'));
            return;
          }
          setFormError(err instanceof ApiError ? err.message : t('report.error'));
        },
      },
    );
  };

  return (
    <Modal visible={visible} onRequestClose={onClose} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View
          style={styles.dialog}
          testID="report-modal"
          accessibilityViewIsModal
          aria-labelledby={titleId}
        >
          <Text style={styles.title} nativeID={titleId}>
            {t('report.title')}
          </Text>
          {submitted ? (
            <View ref={successRef} tabIndex={-1} accessibilityLiveRegion="polite">
              <Text style={styles.successText} testID="report-success">
                {t('report.success')}
              </Text>
              <Button label={t('common.close')} block onPress={onClose} testID="report-close" />
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.form}>
              <Text style={styles.subtitle}>{t('report.subtitle')}</Text>
              {!isAuthenticated ? (
                <Text style={styles.guestHint} testID="report-guest-hint">
                  {t('report.guest_hint')}
                </Text>
              ) : null}

              <Text style={styles.label}>{t('report.field_label')}</Text>
              <View style={styles.fieldList}>
                {REPORT_FIELDS.map((value) => (
                  <Chip
                    key={value}
                    label={t(`report.field_${value}`)}
                    active={field === value}
                    onPress={() => selectField(value)}
                    testID={`report-field-${value}`}
                  />
                ))}
              </View>
              {fieldError ? (
                <Text style={styles.errorText} testID="report-field-error">
                  {fieldError}
                </Text>
              ) : null}

              <Input
                label={t('report.message_label')}
                placeholder={t('report.message_placeholder')}
                value={message}
                onChangeText={(text) => {
                  setMessage(text);
                  setMessageError(undefined);
                }}
                multiline
                errorText={messageError}
                testID="report-message"
              />

              {formError ? (
                <Text style={styles.errorText} testID="report-form-error">
                  {formError}
                </Text>
              ) : null}

              <View style={styles.actions}>
                <Button
                  label={t('common.cancel')}
                  variant="outline"
                  onPress={onClose}
                  disabled={reportScholarship.isPending}
                  testID="report-cancel"
                />
                <Button
                  label={reportScholarship.isPending ? t('report.submitting') : t('report.submit')}
                  onPress={submit}
                  loading={reportScholarship.isPending}
                  disabled={reportScholarship.isPending}
                  testID="report-submit"
                />
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '85%',
    borderRadius: 16,
    padding: 16,
    backgroundColor: colors.backgroundLight0,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textLight900,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: colors.textLight500,
  },
  guestHint: {
    marginTop: 8,
    fontSize: 13,
    color: colors.warning700,
  },
  form: {
    paddingBottom: 4,
  },
  label: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textLight500,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fieldList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.error600,
  },
  successText: {
    marginTop: 8,
    marginBottom: 16,
    fontSize: 15,
    lineHeight: 22,
    color: colors.success700,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
