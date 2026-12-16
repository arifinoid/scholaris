import { apiRequest, unwrapData } from './client';
import type { PushPlatform, PushToken } from './types';

/**
 * `POST /me/push-tokens` — registers an Expo push token for the signed-in user.
 * The endpoint is idempotent per `(user, token)`, so re-registering an
 * unchanged token is safe.
 */
export async function registerPushToken(token: string, platform: PushPlatform): Promise<PushToken> {
  const payload = await apiRequest<PushToken | { data: PushToken }>('/me/push-tokens', {
    method: 'POST',
    body: { token, platform },
  });
  return unwrapData(payload);
}

/** `DELETE /me/push-tokens` — removes one of the signed-in user's tokens. */
export async function unregisterPushToken(token: string): Promise<void> {
  await apiRequest<unknown>('/me/push-tokens', {
    method: 'DELETE',
    body: { token },
  });
}

/** `GET /me/push-tokens` — the signed-in user's registered push tokens. */
export async function listPushTokens(): Promise<PushToken[]> {
  const payload = await apiRequest<PushToken[] | { data: PushToken[] }>('/me/push-tokens');
  return unwrapData(payload);
}
