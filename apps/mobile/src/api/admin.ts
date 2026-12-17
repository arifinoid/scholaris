import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { apiRequest, unwrapData, type QueryParams } from './client';
import type {
  AdminReport,
  AdminSource,
  DocumentInput,
  DocumentRequirement,
  PaginatedReports,
  PaginatedScrapeRuns,
  PaginatedScholarships,
  ReportListParams,
  ReviewReportInput,
  Scholarship,
  ScholarshipListParams,
  ScholarshipPatch,
  ScholarshipInput,
  ScrapeRun,
  ScrapeRunListParams,
  SourceInput,
  StaleInput,
  StepInput,
  ApplicationStep,
  TimelineEvent,
  TimelineEventInput,
} from './types';

export const adminKeys = {
  all: ['admin'] as const,
  scholarships: (params: ScholarshipListParams) => ['admin', 'scholarships', params] as const,
  scholarship: (id: number) => ['admin', 'scholarships', id] as const,
  sources: ['admin', 'sources'] as const,
  scrapeRuns: (params: ScrapeRunListParams) => ['admin', 'scrape-runs', params] as const,
  scrapeRun: (id: number) => ['admin', 'scrape-runs', id] as const,
  reports: (params: ReportListParams) => ['admin', 'reports', params] as const,
  report: (id: number) => ['admin', 'reports', id] as const,
  pendingReports: ['admin', 'reports', 'pending'] as const,
};

/* ------------------------------------------------------------------ *
 * Scholarships
 * ------------------------------------------------------------------ */

/** `GET /admin/scholarships` — the same filters and pagination as the public list. */
export async function fetchAdminScholarships(
  params: ScholarshipListParams = {},
): Promise<PaginatedScholarships> {
  const query: QueryParams = {
    country: params.country,
    level: params.level,
    status: params.status,
    q: params.q,
    sort: params.sort,
    page: params.page,
    per_page: params.per_page,
  };
  return apiRequest<PaginatedScholarships>('/admin/scholarships', { query });
}

/** `GET /admin/scholarships/{id}` — one scholarship with documents, steps, timeline, source. */
export async function fetchAdminScholarship(id: number): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship | { data: Scholarship }>(
    `/admin/scholarships/${id}`,
  );
  return unwrapData(payload);
}

/** `POST /admin/scholarships`. */
export async function createScholarship(input: ScholarshipInput): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship | { data: Scholarship }>('/admin/scholarships', {
    method: 'POST',
    body: input,
  });
  return unwrapData(payload);
}

/** `PUT /admin/scholarships/{id}` — only the sent fields are written. */
export async function updateScholarship(id: number, patch: ScholarshipPatch): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship | { data: Scholarship }>(
    `/admin/scholarships/${id}`,
    { method: 'PUT', body: patch },
  );
  return unwrapData(payload);
}

/** `DELETE /admin/scholarships/{id}` — the API answers `204`. */
export async function deleteScholarship(id: number): Promise<void> {
  await apiRequest<void>(`/admin/scholarships/${id}`, { method: 'DELETE' });
}

/** `POST /admin/scholarships/{id}/verify` — stamps `verified_at` and opens the listing. */
export async function verifyScholarship(id: number): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship | { data: Scholarship }>(
    `/admin/scholarships/${id}/verify`,
    { method: 'POST', body: {} },
  );
  return unwrapData(payload);
}

/** `PATCH /admin/scholarships/{id}/stale`. */
export async function setScholarshipStale(id: number, stale: boolean): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship | { data: Scholarship }>(
    `/admin/scholarships/${id}/stale`,
    { method: 'PATCH', body: { stale_flag: stale } satisfies StaleInput },
  );
  return unwrapData(payload);
}

/* ------------------------------------------------------------------ *
 * Nested content: documents, steps, timeline
 * ------------------------------------------------------------------ */

function useAdminMutation<TPayload, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TPayload>,
): UseMutationResult<TPayload, Error, TVariables> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

/** `GET /admin/scholarships/{id}/documents`. */
export async function fetchDocuments(scholarshipID: number): Promise<DocumentRequirement[]> {
  const payload = await apiRequest<{ data: DocumentRequirement[] }>(
    `/admin/scholarships/${scholarshipID}/documents`,
  );
  return payload.data;
}

/** `POST /admin/scholarships/{id}/documents`. */
export async function createDocument(
  scholarshipID: number,
  input: DocumentInput,
): Promise<DocumentRequirement> {
  const payload = await apiRequest<DocumentRequirement | { data: DocumentRequirement }>(
    `/admin/scholarships/${scholarshipID}/documents`,
    { method: 'POST', body: input },
  );
  return unwrapData(payload);
}

/** `PUT /admin/documents/{id}`. */
export async function updateDocument(
  id: number,
  input: DocumentInput,
): Promise<DocumentRequirement> {
  const payload = await apiRequest<DocumentRequirement | { data: DocumentRequirement }>(
    `/admin/documents/${id}`,
    { method: 'PUT', body: input },
  );
  return unwrapData(payload);
}

/** `DELETE /admin/documents/{id}`. */
export async function deleteDocument(id: number): Promise<void> {
  await apiRequest<void>(`/admin/documents/${id}`, { method: 'DELETE' });
}

/** `GET /admin/scholarships/{id}/steps`. */
export async function fetchSteps(scholarshipID: number): Promise<ApplicationStep[]> {
  const payload = await apiRequest<{ data: ApplicationStep[] }>(
    `/admin/scholarships/${scholarshipID}/steps`,
  );
  return payload.data;
}

/** `POST /admin/scholarships/{id}/steps`. */
export async function createStep(
  scholarshipID: number,
  input: StepInput,
): Promise<ApplicationStep> {
  const payload = await apiRequest<ApplicationStep | { data: ApplicationStep }>(
    `/admin/scholarships/${scholarshipID}/steps`,
    { method: 'POST', body: input },
  );
  return unwrapData(payload);
}

/** `PUT /admin/steps/{id}`. */
export async function updateStep(id: number, input: StepInput): Promise<ApplicationStep> {
  const payload = await apiRequest<ApplicationStep | { data: ApplicationStep }>(
    `/admin/steps/${id}`,
    { method: 'PUT', body: input },
  );
  return unwrapData(payload);
}

/** `DELETE /admin/steps/{id}`. */
export async function deleteStep(id: number): Promise<void> {
  await apiRequest<void>(`/admin/steps/${id}`, { method: 'DELETE' });
}

/** `GET /admin/scholarships/{id}/timeline`. */
export async function fetchTimelineEvents(scholarshipID: number): Promise<TimelineEvent[]> {
  const payload = await apiRequest<{ data: TimelineEvent[] }>(
    `/admin/scholarships/${scholarshipID}/timeline`,
  );
  return payload.data;
}

/** `POST /admin/scholarships/{id}/timeline`. */
export async function createTimelineEvent(
  scholarshipID: number,
  input: TimelineEventInput,
): Promise<TimelineEvent> {
  const payload = await apiRequest<TimelineEvent | { data: TimelineEvent }>(
    `/admin/scholarships/${scholarshipID}/timeline`,
    { method: 'POST', body: input },
  );
  return unwrapData(payload);
}

/** `PUT /admin/timeline/{id}`. */
export async function updateTimelineEvent(
  id: number,
  input: TimelineEventInput,
): Promise<TimelineEvent> {
  const payload = await apiRequest<TimelineEvent | { data: TimelineEvent }>(
    `/admin/timeline/${id}`,
    { method: 'PUT', body: input },
  );
  return unwrapData(payload);
}

/** `DELETE /admin/timeline/{id}`. */
export async function deleteTimelineEvent(id: number): Promise<void> {
  await apiRequest<void>(`/admin/timeline/${id}`, { method: 'DELETE' });
}

/* ------------------------------------------------------------------ *
 * Sources and scrape runs
 * ------------------------------------------------------------------ */

/** `GET /admin/sources` — every source, ordered by name. */
export async function fetchSources(): Promise<AdminSource[]> {
  const payload = await apiRequest<{ data: AdminSource[] }>('/admin/sources');
  return payload.data;
}

/** `POST /admin/sources`. */
export async function createSource(input: SourceInput): Promise<AdminSource> {
  const payload = await apiRequest<AdminSource | { data: AdminSource }>('/admin/sources', {
    method: 'POST',
    body: input,
  });
  return unwrapData(payload);
}

/** `PUT /admin/sources/{id}`. */
export async function updateSource(id: number, input: SourceInput): Promise<AdminSource> {
  const payload = await apiRequest<AdminSource | { data: AdminSource }>(`/admin/sources/${id}`, {
    method: 'PUT',
    body: input,
  });
  return unwrapData(payload);
}

/** `DELETE /admin/sources/{id}`. */
export async function deleteSource(id: number): Promise<void> {
  await apiRequest<void>(`/admin/sources/${id}`, { method: 'DELETE' });
}

/** `POST /admin/sources/{id}/run` — queues a scrape and returns the pending run (`202`). */
export async function runSource(id: number): Promise<ScrapeRun> {
  const payload = await apiRequest<ScrapeRun | { data: ScrapeRun }>(`/admin/sources/${id}/run`, {
    method: 'POST',
    body: {},
  });
  return unwrapData(payload);
}

/** `GET /admin/scrape-runs` — newest first, filterable by source and status. */
export async function fetchScrapeRuns(
  params: ScrapeRunListParams = {},
): Promise<PaginatedScrapeRuns> {
  const query: QueryParams = {
    source_id: params.source_id,
    status: params.status,
    page: params.page,
    per_page: params.per_page,
  };
  return apiRequest<PaginatedScrapeRuns>('/admin/scrape-runs', { query });
}

/** `GET /admin/scrape-runs/{id}` — one run with its source summary. */
export async function fetchScrapeRun(id: number): Promise<ScrapeRun> {
  const payload = await apiRequest<ScrapeRun | { data: ScrapeRun }>(`/admin/scrape-runs/${id}`);
  return unwrapData(payload);
}

/* ------------------------------------------------------------------ *
 * Correction reports
 * ------------------------------------------------------------------ */

/** `GET /admin/reports` — newest first, filterable by status and scholarship. */
export async function fetchReports(params: ReportListParams = {}): Promise<PaginatedReports> {
  const query: QueryParams = {
    status: params.status,
    scholarship_id: params.scholarship_id,
    page: params.page,
    per_page: params.per_page,
  };
  return apiRequest<PaginatedReports>('/admin/reports', { query });
}

/** `GET /admin/reports/{id}` — one report with its reporter and scholarship. */
export async function fetchReport(id: number): Promise<AdminReport> {
  const payload = await apiRequest<AdminReport | { data: AdminReport }>(`/admin/reports/${id}`);
  return unwrapData(payload);
}

/** `PATCH /admin/reports/{id}` — approve or reject. */
export async function reviewReport(id: number, input: ReviewReportInput): Promise<AdminReport> {
  const payload = await apiRequest<AdminReport | { data: AdminReport }>(`/admin/reports/${id}`, {
    method: 'PATCH',
    body: input,
  });
  return unwrapData(payload);
}

/* ------------------------------------------------------------------ *
 * Hooks
 * ------------------------------------------------------------------ */

/** Infinite-scroll scholarship list for the admin console. */
export function useAdminScholarships(params: ScholarshipListParams = {}) {
  return useInfiniteQuery({
    queryKey: adminKeys.scholarships(params),
    queryFn: ({ pageParam }) => fetchAdminScholarships({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });
}

export function useAdminScholarship(id: number | undefined): UseQueryResult<Scholarship, Error> {
  return useQuery({
    queryKey: adminKeys.scholarship(id ?? 0),
    queryFn: () => fetchAdminScholarship(id ?? 0),
    enabled: Boolean(id),
  });
}

export function useDocuments(scholarshipID: number | undefined) {
  return useQuery({
    queryKey: ['admin', 'documents', scholarshipID ?? 0],
    queryFn: () => fetchDocuments(scholarshipID ?? 0),
    enabled: Boolean(scholarshipID),
  });
}

export function useSteps(scholarshipID: number | undefined) {
  return useQuery({
    queryKey: ['admin', 'steps', scholarshipID ?? 0],
    queryFn: () => fetchSteps(scholarshipID ?? 0),
    enabled: Boolean(scholarshipID),
  });
}

export function useTimelineEvents(scholarshipID: number | undefined) {
  return useQuery({
    queryKey: ['admin', 'timeline', scholarshipID ?? 0],
    queryFn: () => fetchTimelineEvents(scholarshipID ?? 0),
    enabled: Boolean(scholarshipID),
  });
}

export function useAdminSources(): UseQueryResult<AdminSource[], Error> {
  return useQuery({ queryKey: adminKeys.sources, queryFn: fetchSources });
}

/**
 * Scrape run log. While any run on any page is still `pending` or `running` the
 * query polls, so an admin who just triggered a scrape sees it finish without
 * pulling to refresh.
 */
export function useScrapeRuns(params: ScrapeRunListParams = {}) {
  return useInfiniteQuery({
    queryKey: adminKeys.scrapeRuns(params),
    queryFn: ({ pageParam }) => fetchScrapeRuns({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
    refetchInterval: (query) => {
      const active = query.state.data?.pages.some((page) =>
        page.data.some((run) => run.status === 'pending' || run.status === 'running'),
      );
      return active ? 10_000 : false;
    },
  });
}

export function useScrapeRun(id: number | undefined): UseQueryResult<ScrapeRun, Error> {
  return useQuery({
    queryKey: adminKeys.scrapeRun(id ?? 0),
    queryFn: () => fetchScrapeRun(id ?? 0),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' || query.state.data?.status === 'running'
        ? 10_000
        : false,
  });
}

/** Infinite-scroll correction report queue for the admin console. */
export function useReports(params: ReportListParams = {}) {
  return useInfiniteQuery({
    queryKey: adminKeys.reports(params),
    queryFn: ({ pageParam }) => fetchReports({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });
}

export function useReport(id: number | undefined): UseQueryResult<AdminReport, Error> {
  return useQuery({
    queryKey: adminKeys.report(id ?? 0),
    queryFn: () => fetchReport(id ?? 0),
    enabled: Boolean(id),
  });
}

/** Total pending reports, for the console badge. */
export function usePendingReportCount(): UseQueryResult<number, Error> {
  return useQuery({
    queryKey: adminKeys.pendingReports,
    queryFn: async () => (await fetchReports({ status: 'pending', per_page: 1 })).meta.total,
    staleTime: 60_000,
  });
}

export function useCreateScholarship() {
  return useAdminMutation(createScholarship);
}

export function useUpdateScholarship() {
  return useAdminMutation(({ id, patch }: { id: number; patch: ScholarshipPatch }) =>
    updateScholarship(id, patch),
  );
}

export function useDeleteScholarship() {
  return useAdminMutation(deleteScholarship);
}

export function useVerifyScholarship() {
  return useAdminMutation(verifyScholarship);
}

export function useSetScholarshipStale() {
  return useAdminMutation(({ id, stale }: { id: number; stale: boolean }) =>
    setScholarshipStale(id, stale),
  );
}

export function useCreateDocument() {
  return useAdminMutation(
    ({ scholarshipId, input }: { scholarshipId: number; input: DocumentInput }) =>
      createDocument(scholarshipId, input),
  );
}

export function useUpdateDocument() {
  return useAdminMutation(({ id, input }: { id: number; input: DocumentInput }) =>
    updateDocument(id, input),
  );
}

export function useDeleteDocument() {
  return useAdminMutation(deleteDocument);
}

export function useCreateStep() {
  return useAdminMutation(({ scholarshipId, input }: { scholarshipId: number; input: StepInput }) =>
    createStep(scholarshipId, input),
  );
}

export function useUpdateStep() {
  return useAdminMutation(({ id, input }: { id: number; input: StepInput }) =>
    updateStep(id, input),
  );
}

export function useDeleteStep() {
  return useAdminMutation(deleteStep);
}

export function useCreateTimelineEvent() {
  return useAdminMutation(
    ({ scholarshipId, input }: { scholarshipId: number; input: TimelineEventInput }) =>
      createTimelineEvent(scholarshipId, input),
  );
}

export function useUpdateTimelineEvent() {
  return useAdminMutation(({ id, input }: { id: number; input: TimelineEventInput }) =>
    updateTimelineEvent(id, input),
  );
}

export function useDeleteTimelineEvent() {
  return useAdminMutation(deleteTimelineEvent);
}

export function useCreateSource() {
  return useAdminMutation(createSource);
}

export function useUpdateSource() {
  return useAdminMutation(({ id, input }: { id: number; input: SourceInput }) =>
    updateSource(id, input),
  );
}

export function useDeleteSource() {
  return useAdminMutation(deleteSource);
}

export function useRunSource() {
  return useAdminMutation(runSource);
}

export function useReviewReport() {
  return useAdminMutation(({ id, input }: { id: number; input: ReviewReportInput }) =>
    reviewReport(id, input),
  );
}
