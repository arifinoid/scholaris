import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { applications, type UserApplication } from '../data/applications';

export const applicationKeys = {
  all: ['applications'] as const,
};

/** Placeholder fetcher; replace with `GET /me/applications` when the API is up. */
export async function fetchApplications(): Promise<UserApplication[]> {
  return Promise.resolve(applications);
}

export function useApplications(): UseQueryResult<UserApplication[], Error> {
  return useQuery({
    queryKey: applicationKeys.all,
    queryFn: fetchApplications,
  });
}
