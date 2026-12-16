import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { apiRequest, unwrapData, type QueryParams } from './client';
import type {
  ApplicationDocument,
  ApplicationListParams,
  CreateApplicationInput,
  PaginatedApplications,
  UpdateApplicationInput,
  UpdateDocumentInput,
  UploadDocumentFile,
  UserApplication,
} from './types';

export const applicationKeys = {
  all: ['applications'] as const,
  list: (params: ApplicationListParams) => ['applications', 'list', params] as const,
  detail: (id: number) => ['applications', 'detail', id] as const,
  documents: (id: number) => ['applications', 'documents', id] as const,
};

/** `GET /me/applications` — the current user's tracked applications. */
export async function fetchApplications(
  params: ApplicationListParams = {},
): Promise<PaginatedApplications> {
  const query: QueryParams = { page: params.page, per_page: params.per_page };
  return apiRequest<PaginatedApplications>('/me/applications', { query });
}

/** `GET /me/applications/{id}` — one application with documents and progress. */
export async function fetchApplication(id: number): Promise<UserApplication> {
  const payload = await apiRequest<UserApplication | { data: UserApplication }>(
    `/me/applications/${id}`,
  );
  return unwrapData(payload);
}

/** `POST /me/applications` — start tracking a scholarship. */
export async function createApplication(input: CreateApplicationInput): Promise<UserApplication> {
  const payload = await apiRequest<UserApplication | { data: UserApplication }>(
    '/me/applications',
    { method: 'POST', body: input },
  );
  return unwrapData(payload);
}

/** `PATCH /me/applications/{id}` — partial update of status/step/notes. */
export async function updateApplication(
  id: number,
  patch: UpdateApplicationInput,
): Promise<UserApplication> {
  const payload = await apiRequest<UserApplication | { data: UserApplication }>(
    `/me/applications/${id}`,
    { method: 'PATCH', body: patch },
  );
  return unwrapData(payload);
}

/** `DELETE /me/applications/{id}` — stops tracking; the API answers `204`. */
export async function deleteApplication(id: number): Promise<void> {
  await apiRequest<void>(`/me/applications/${id}`, { method: 'DELETE' });
}

/** `GET /me/applications/{id}/documents` — the application's checklist. */
export async function fetchApplicationDocuments(id: number): Promise<ApplicationDocument[]> {
  const payload = await apiRequest<ApplicationDocument[] | { data: ApplicationDocument[] }>(
    `/me/applications/${id}/documents`,
  );
  return unwrapData(payload);
}

/** `PATCH /me/documents/{id}` — update one document's status or note. */
export async function updateDocument(
  id: number,
  patch: UpdateDocumentInput,
): Promise<ApplicationDocument> {
  const payload = await apiRequest<ApplicationDocument | { data: ApplicationDocument }>(
    `/me/documents/${id}`,
    { method: 'PATCH', body: patch },
  );
  return unwrapData(payload);
}

/**
 * `POST /me/documents/{id}/upload` — multipart upload. `client.ts` forwards
 * the `FormData` untouched so the platform can add the multipart boundary.
 */
export async function uploadDocument(
  id: number,
  file: UploadDocumentFile,
): Promise<ApplicationDocument> {
  const form = new FormData();
  const value =
    typeof (file as { uri?: string }).uri === 'string'
      ? (file as unknown as { uri: string; name?: string; type?: string })
      : (file as unknown as Blob);
  // React Native's `FormData` accepts a `{ uri, name, type }` descriptor at
  // runtime; the DOM typings only know `Blob`, so cast at this boundary.
  form.append('file', value as unknown as Blob);

  const payload = await apiRequest<ApplicationDocument | { data: ApplicationDocument }>(
    `/me/documents/${id}/upload`,
    { method: 'POST', body: form },
  );
  return unwrapData(payload);
}

/** `DELETE /me/documents/{id}/upload` — remove the stored file. */
export async function removeDocumentUpload(id: number): Promise<ApplicationDocument> {
  const payload = await apiRequest<ApplicationDocument | { data: ApplicationDocument }>(
    `/me/documents/${id}/upload`,
    { method: 'DELETE' },
  );
  return unwrapData(payload);
}

/** Paged tracker list; changing params refetches from the API. */
export function useApplications(
  params: ApplicationListParams = {},
  options: { enabled?: boolean } = {},
): UseQueryResult<PaginatedApplications, Error> {
  return useQuery({
    queryKey: applicationKeys.list(params),
    queryFn: () => fetchApplications(params),
    enabled: options.enabled,
  });
}

export function useApplication(id: number | null): UseQueryResult<UserApplication, Error> {
  return useQuery({
    queryKey: applicationKeys.detail(id ?? -1),
    queryFn: () => fetchApplication(id ?? -1),
    enabled: id !== null,
  });
}

export function useApplicationDocuments(
  id: number | null,
): UseQueryResult<ApplicationDocument[], Error> {
  return useQuery({
    queryKey: applicationKeys.documents(id ?? -1),
    queryFn: () => fetchApplicationDocuments(id ?? -1),
    enabled: id !== null,
  });
}

/** Invalidates every applications query (list, detail, documents) by prefix. */
function useInvalidateApplications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: applicationKeys.all });
}

export function useCreateApplication(): UseMutationResult<
  UserApplication,
  Error,
  CreateApplicationInput
> {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: createApplication,
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateApplication(): UseMutationResult<
  UserApplication,
  Error,
  { id: number; patch: UpdateApplicationInput }
> {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: ({ id, patch }) => updateApplication(id, patch),
    onSuccess: (application) => {
      // Prefix invalidation covers the list and the documents sub-collection;
      // the detail key is named explicitly for clarity.
      void queryClient.invalidateQueries({ queryKey: applicationKeys.detail(application.id) });
      void invalidate();
    },
  });
}

export function useDeleteApplication(): UseMutationResult<void, Error, number> {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: deleteApplication,
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateDocument(): UseMutationResult<
  ApplicationDocument,
  Error,
  { id: number; patch: UpdateDocumentInput }
> {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: ({ id, patch }) => updateDocument(id, patch),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUploadDocument(): UseMutationResult<
  ApplicationDocument,
  Error,
  { id: number; file: UploadDocumentFile }
> {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: ({ id, file }) => uploadDocument(id, file),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useRemoveDocumentUpload(): UseMutationResult<ApplicationDocument, Error, number> {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: removeDocumentUpload,
    onSuccess: () => {
      void invalidate();
    },
  });
}
