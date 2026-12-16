import { useInfiniteQuery, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { apiRequest, type QueryParams } from './client';
import type {
  PaginatedScholarships,
  Scholarship,
  ScholarshipFilters,
  ScholarshipListParams,
} from './types';

export const scholarshipKeys = {
  all: ['scholarships'] as const,
  list: (params: ScholarshipListParams) => ['scholarships', 'list', params] as const,
  detail: (slug: string) => ['scholarships', 'detail', slug] as const,
  filters: ['scholarships', 'filters'] as const,
};

/** `GET /scholarships` — filtered, sorted, paginated. */
export async function fetchScholarships(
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
  return apiRequest<PaginatedScholarships>('/scholarships', { query });
}

/**
 * `GET /scholarships/{slug}` — detail with documents, steps, timeline, source.
 * The API wraps the resource in a `data` envelope; unwrap it.
 */
export async function fetchScholarshipBySlug(slug: string): Promise<Scholarship> {
  const payload = await apiRequest<Scholarship & { data?: Scholarship }>(
    `/scholarships/${encodeURIComponent(slug)}`,
  );
  return payload.data ?? payload;
}

/**
 * `GET /meta/filters` — distinct filter options. The API wraps the options in
 * a `data` envelope; accept the bare shape too so a proxy/older deployment
 * still works.
 */
export async function fetchScholarshipFilters(): Promise<ScholarshipFilters> {
  const payload = await apiRequest<ScholarshipFilters & { data?: ScholarshipFilters }>(
    '/meta/filters',
  );
  return payload.data ?? payload;
}

/**
 * The API stores `benefits` as a single text column. Accept a JSON array, a
 * newline/semicolon separated list, or free text and always return a list the
 * UI can render.
 */
export function parseBenefits(value: string | null | undefined): string[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((entry): entry is string => typeof entry === 'string');
      }
    } catch {
      // Fall through to plain-text handling.
    }
  }

  const parts = trimmed
    .split(/\r?\n/)
    .flatMap((line) => line.split(';'))
    .map((line) => line.replace(/^\s*[-•*\d.)\s]+/, '').trim())
    .filter(Boolean);

  return parts.length > 0 ? parts : [trimmed];
}

/**
 * Infinite-scroll list. Filters/search are applied server-side; each page is
 * keyed by its params so changing a filter refetches from page 1.
 */
export function useScholarships(params: ScholarshipListParams = {}) {
  return useInfiniteQuery({
    queryKey: scholarshipKeys.list(params),
    queryFn: ({ pageParam }) => fetchScholarships({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });
}

export function useScholarship(slug: string | undefined): UseQueryResult<Scholarship, Error> {
  return useQuery({
    queryKey: scholarshipKeys.detail(slug ?? ''),
    queryFn: () => fetchScholarshipBySlug(slug ?? ''),
    enabled: Boolean(slug),
  });
}

export function useScholarshipFilters(): UseQueryResult<ScholarshipFilters, Error> {
  return useQuery({
    queryKey: scholarshipKeys.filters,
    queryFn: fetchScholarshipFilters,
  });
}
