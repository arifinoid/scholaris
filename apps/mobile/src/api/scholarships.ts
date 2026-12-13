import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import {
  scholarships,
  uniqueCountries,
  uniqueLevels,
  uniqueProviders,
  type Scholarship,
} from '../data/scholarships';

export const scholarshipKeys = {
  all: ['scholarships'] as const,
  detail: (slug: string) => ['scholarships', 'detail', slug] as const,
  filters: ['scholarships', 'filters'] as const,
};

/**
 * Placeholder fetchers. Swap the bodies for `api.get('/scholarships')` once the
 * Laravel for Go API is reachable; the query keys stay the same.
 */
export async function fetchScholarships(): Promise<Scholarship[]> {
  return Promise.resolve(scholarships);
}

export async function fetchScholarshipBySlug(slug: string): Promise<Scholarship> {
  const found = scholarships.find((item) => item.slug === slug);
  if (!found) {
    throw new Error(`Scholarship not found: ${slug}`);
  }
  return found;
}

export interface ScholarshipFilters {
  countries: string[];
  levels: string[];
  providers: string[];
}

export async function fetchScholarshipFilters(): Promise<ScholarshipFilters> {
  return Promise.resolve({
    countries: uniqueCountries,
    levels: uniqueLevels,
    providers: uniqueProviders,
  });
}

export function useScholarships(): UseQueryResult<Scholarship[], Error> {
  return useQuery({
    queryKey: scholarshipKeys.all,
    queryFn: fetchScholarships,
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
