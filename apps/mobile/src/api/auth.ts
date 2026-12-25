import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';

import { apiRequest, unwrapData } from './client';
import type { AuthSession, AuthUser, UpdateProfileInput } from './types';

export const authKeys = {
  all: ['auth'] as const,
  me: ['auth', 'me'] as const,
};

/**
 * `GET /me` — the authenticated user profile. Pass an explicit token to use a
 * bearer token that is not (yet) in the auth store, e.g. the Google callback.
 */
export async function fetchMe(token?: string): Promise<AuthUser> {
  const payload = await apiRequest<AuthUser | { data: AuthUser }>('/me', { token });
  return unwrapData(payload);
}

/**
 * `PATCH /me` — persists locale and/or reminder preferences server-side. The
 * API returns the updated user resource.
 */
export async function updateProfile(patch: UpdateProfileInput): Promise<AuthUser> {
  const payload = await apiRequest<AuthUser | { data: AuthUser }>('/me', {
    method: 'PATCH',
    body: patch,
  });
  return unwrapData(payload);
}

/** Convenience wrapper for the locale-only patch used by the language chips. */
export async function updateLocale(locale: string): Promise<AuthUser> {
  return updateProfile({ locale });
}

/** Reactive profile query. Requires a bearer token; disabled for guests. */
export function useMe(options: { enabled?: boolean } = {}): UseQueryResult<AuthUser, Error> {
  return useQuery({
    queryKey: authKeys.me,
    // Wrapped so TanStack's query-function context is not passed as `token`.
    queryFn: () => fetchMe(),
    staleTime: 5 * 60_000,
    enabled: options.enabled,
  });
}

/** Persists profile changes and refreshes the cached `GET /me` query. */
export function useUpdateProfile(): UseMutationResult<AuthUser, Error, UpdateProfileInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });
}

/**
 * Email/password sign-in. Returns the user and the plaintext bearer token;
 * the caller persists it through the auth store.
 */
export async function loginRequest(email: string, password: string): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export async function registerRequest(input: RegisterInput): Promise<AuthSession> {
  return apiRequest<AuthSession>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

/**
 * Revokes the current token. Best-effort: a failure here must not prevent the
 * local session from being cleared, so callers clear regardless.
 */
export async function logoutRequest(token: string | null): Promise<void> {
  await apiRequest<{ message: string }>('/auth/logout', { method: 'POST', token });
}
