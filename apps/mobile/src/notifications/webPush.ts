import { fetchWebPushConfig } from '../api/webPush';
import { registerPushToken, unregisterPushToken } from '../api/pushTokens';
import {
  deleteStoredPushToken,
  readStoredPushToken,
  writeStoredPushToken,
} from '../storage/pushTokenStorage';
import { useAuthStore } from '../store/authStore';

const BASE64_URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const SERVICE_WORKER_URL = '/service-worker.js';

/**
 * Decodes a base64url key (RFC 4648 §5, no padding) into bytes. The VAPID
 * public key arrives base64url from `GET /meta/push`, and the browser expects
 * the raw `Uint8Array` as `applicationServerKey`. Hand-rolled because React
 * Native has no `atob`.
 */
/* eslint-disable no-bitwise -- Base64 decoding is inherently bitwise. */
export function decodeVapidKey(value: string): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;

  for (const char of value) {
    const digit = BASE64_URL_ALPHABET.indexOf(char);
    if (digit < 0) continue;
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
      buffer &= (1 << bits) - 1;
    }
  }

  return new Uint8Array(bytes);
}
/* eslint-enable no-bitwise */

/** The browser's service worker container, or null when unsupported/absent. */
function getServiceWorkerContainer(): ServiceWorkerContainer | null {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return null;
  return navigator.serviceWorker;
}

/**
 * Resolves the registration for this page, or undefined when this document has
 * none. Deliberately does not fall back to `container.ready`: that promise never
 * resolves when no service worker is registered, which would hang logout on web.
 */
async function resolveRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  const container = getServiceWorkerContainer();
  if (!container || typeof container.getRegistration !== 'function') return undefined;

  return container.getRegistration();
}

/**
 * Subscribes the browser to push. The manager is a parameter so tests can
 * inject a fake; production callers pass `registration.pushManager`.
 */
export async function subscribeToWebPush(
  pushManager: PushManager,
  vapidPublicKey: string,
): Promise<PushSubscription> {
  return pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeVapidKey(vapidPublicKey),
  });
}

/**
 * Registers the service worker and subscribes the browser to web push. The
 * subscription JSON is stored verbatim as the push token — the backend
 * unmarshals it into `webpush.Subscription` — and is never wrapped or encoded.
 * Every failure is swallowed so push never blocks startup.
 */
export async function registerWebPush(): Promise<void> {
  try {
    const container = getServiceWorkerContainer();
    if (!container) return;

    const config = await fetchWebPushConfig();
    if (!config.enabled || !config.public_key) return;

    const registration = await container.register(SERVICE_WORKER_URL);
    await container.ready;

    const subscription = await subscribeToWebPush(registration.pushManager, config.public_key);
    const token = JSON.stringify(subscription);

    await registerPushToken(token, 'web');

    const { user } = useAuthStore.getState();
    if (user) {
      await writeStoredPushToken({ token, platform: 'web', userId: user.id });
    }
  } catch {
    // Push registration is best-effort: a denied permission, an unsupported
    // browser or an API failure must never break startup.
  }
}

/**
 * Removes the browser subscription and the stored token from the API. Called on
 * logout; failures are ignored so signing out always completes.
 */
export async function unregisterWebPush(): Promise<void> {
  try {
    const registration = await resolveRegistration();
    const subscription = registration ? await registration.pushManager.getSubscription() : null;
    if (subscription) await subscription.unsubscribe();
  } catch {
    // Best-effort: the browser may have no registration yet.
  }

  const stored = await readStoredPushToken();
  if (!stored) return;

  try {
    await unregisterPushToken(stored.token);
  } catch {
    // Best-effort: the token may already be gone server-side.
  } finally {
    await deleteStoredPushToken();
  }
}

/** Shows a local notification through the service worker registration. */
export async function showWebNotification(title: string, body: string): Promise<void> {
  try {
    const registration = await resolveRegistration();
    if (registration) await registration.showNotification(title, { body });
  } catch {
    // Best-effort: no registration or denied permission just means no alert.
  }
}
