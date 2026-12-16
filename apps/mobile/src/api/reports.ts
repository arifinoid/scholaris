import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import { ApiError, apiRequest, unwrapData } from './client';
import type { CorrectionReport, CorrectionReportField } from './types';

/**
 * Reportable scholarship fields, in display order. Labels are localized at
 * render time (`report.field_<value>`); the enum value is what gets sent.
 */
export const REPORT_FIELDS: CorrectionReportField[] = [
  'name',
  'provider',
  'country',
  'level',
  'funding',
  'status',
  'deadline_at',
  'announced_at',
  'duration',
  'language',
  'eligibility_summary',
  'benefits',
  'url',
  'other',
];

/** `POST /scholarships/{id}/report` — files a correction report. */
export async function reportScholarship(
  scholarshipID: number,
  field: CorrectionReportField,
  message: string,
): Promise<CorrectionReport> {
  const payload = await apiRequest<CorrectionReport | { data: CorrectionReport }>(
    `/scholarships/${scholarshipID}/report`,
    { method: 'POST', body: { field, message } },
  );
  return unwrapData(payload);
}

/** Mutation wrapper; screens branch on 401 (sign-in), 409 (duplicate), 422. */
export function useReportScholarship(): UseMutationResult<
  CorrectionReport,
  ApiError,
  { scholarshipId: number; field: CorrectionReportField; message: string }
> {
  return useMutation({
    mutationFn: ({ scholarshipId, field, message }) =>
      reportScholarship(scholarshipId, field, message),
  });
}
