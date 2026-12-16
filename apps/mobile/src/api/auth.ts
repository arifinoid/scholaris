import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { apiRequest, unwrapData } from './client';
import type { AuthSession, AuthUser } from './types';

export const authKeys = {
  all: ['auth'] as const,
  me: ['auth', 'me'] as const,
};

/** `GET /me` — the authenticated user profile. */
export async function fetchMe(): Promise<AuthUser> {
  const payload = await apiRequest<AuthUser | { data: AuthUser }>('/me');
  return unwrapData(payload);
}

/**
 * `PATCH /me` — persists the preferred locale server-side. The API returns
 * the updated user resource.
 */
export async function updateLocale(locale: string): Promise<AuthUser> {
  const payload = await apiRequest<AuthUser | { data: AuthUser }>('/me', {
    method: 'PATCH',
    body: { locale },
  });
  return unwrapData(payload);
}

/** Reactive profile query. Requires a bearer token; disabled for guests. */
export function useMe(): UseQueryResult<AuthUser, Error> {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: fetchMe,
    staleTime: 5 * 60_000,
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
