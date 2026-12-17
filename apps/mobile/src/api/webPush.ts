import { apiRequest, unwrapData } from './client';
import type { WebPushConfig } from './types';

export const webPushKeys = {
  config: ['meta', 'push'] as const,
};

/**
 * `GET /meta/push` — whether the server can deliver web push, plus the VAPID
 * public key the browser subscribes with. The API wraps the payload in a `data`
 * envelope; unwrap it.
 */
export async function fetchWebPushConfig(): Promise<WebPushConfig> {
  const payload = await apiRequest<WebPushConfig | { data: WebPushConfig }>('/meta/push');
  return unwrapData(payload);
}
