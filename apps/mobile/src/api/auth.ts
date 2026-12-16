import { apiRequest } from './client';
import type { AuthSession } from './types';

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
