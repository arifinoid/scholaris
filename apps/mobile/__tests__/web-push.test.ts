import * as SecureStore from 'expo-secure-store';

import { fetchWebPushConfig } from '../src/api/webPush';
import type { WebPushConfig } from '../src/api/types';
import {
  decodeVapidKey,
  registerWebPush,
  showWebNotification,
  subscribeToWebPush,
  unregisterWebPush,
} from '../src/notifications/webPush';
import { useAuthStore } from '../src/store/authStore';

// 65-byte P-256 public key (0x04 || X || Y) encoded base64url without padding.
const VAPID_PUBLIC_KEY =
  'BAABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8';

const DECODED_VAPID_KEY = new Uint8Array([
  4, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
  26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
  50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
]);

const SUBSCRIPTION = {
  endpoint: 'https://push.example.com/subscriptions/abc',
  keys: { p256dh: 'p256dh-public-key', auth: 'auth-secret' },
};

const SUBSCRIPTION_JSON = JSON.stringify(SUBSCRIPTION);

const PUSH_TOKEN_KEY = 'scholaris.push-token';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function noContentResponse(): Response {
  return new Response(null, { status: 204 });
}

function fakeSubscription(): PushSubscription {
  return SUBSCRIPTION as unknown as PushSubscription;
}

function signIn(userId = 1): void {
  useAuthStore.setState({
    user: { id: userId, name: 'Test User', email: 't@example.com', role: 'user' },
    token: 'secret-token',
    isAuthenticated: true,
  });
}

function installServiceWorker(): {
  serviceWorker: ServiceWorkerContainer;
  registration: ServiceWorkerRegistration;
  pushManager: { subscribe: jest.Mock; getSubscription: jest.Mock };
} {
  const pushManager = {
    subscribe: jest.fn(async () => fakeSubscription()),
    getSubscription: jest.fn(async () => fakeSubscription()),
  };
  const registration = {
    pushManager,
    showNotification: jest.fn(async () => undefined),
  } as unknown as ServiceWorkerRegistration;
  const serviceWorker = {
    register: jest.fn(async () => registration),
    ready: Promise.resolve(registration),
    getRegistration: jest.fn(async () => registration),
  } as unknown as ServiceWorkerContainer;

  Object.defineProperty(globalThis, 'navigator', {
    value: { serviceWorker },
    configurable: true,
  });

  return { serviceWorker, registration, pushManager };
}

const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

describe('web push API client', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('fetches the VAPID public key from GET /meta/push', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { enabled: true, public_key: VAPID_PUBLIC_KEY } }));

    const config: WebPushConfig = await fetchWebPushConfig();

    expect(String(fetchMock.mock.calls[0][0])).toBe('http://127.0.0.1:8000/api/v1/meta/push');
    expect(config).toEqual({ enabled: true, public_key: VAPID_PUBLIC_KEY });
  });

  it('returns enabled false with an empty key when the channel is off', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { enabled: false, public_key: '' } }));

    await expect(fetchWebPushConfig()).resolves.toEqual({ enabled: false, public_key: '' });
  });
});

describe('subscribeToWebPush', () => {
  it('subscribes with userVisibleOnly and the decoded VAPID key', async () => {
    const subscription = fakeSubscription();
    const subscribe = jest.fn(async (_options: PushSubscriptionOptionsInit) => subscription);
    const pushManager = { subscribe } as unknown as PushManager;

    const result = await subscribeToWebPush(pushManager, VAPID_PUBLIC_KEY);

    expect(subscribe).toHaveBeenCalledTimes(1);
    const options = subscribe.mock.calls[0][0];
    expect(options.userVisibleOnly).toBe(true);
    expect(options.applicationServerKey).toEqual(DECODED_VAPID_KEY);
    expect(result).toBe(subscription);
  });
});

describe('registerWebPush', () => {
  beforeEach(() => {
    installServiceWorker();
    signIn();
  });

  afterEach(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    }
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('registers the service worker, subscribes and POSTs the subscription JSON', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/meta/push')) {
        return jsonResponse({ data: { enabled: true, public_key: VAPID_PUBLIC_KEY } });
      }
      return jsonResponse({
        data: {
          id: 1,
          token: SUBSCRIPTION_JSON,
          platform: 'web',
          created_at: '2026-12-17T00:00:00Z',
        },
      });
    });

    await registerWebPush();

    const serviceWorker = (globalThis.navigator as Navigator).serviceWorker;
    expect(serviceWorker.register).toHaveBeenCalledWith('/service-worker.js');
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(posts).toHaveLength(1);
    const [url, init] = posts[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    // The backend unmarshals this verbatim into webpush.Subscription.
    expect(JSON.parse(String(init?.body))).toEqual({
      token: SUBSCRIPTION_JSON,
      platform: 'web',
    });
  });

  it('does nothing when the API reports the channel disabled', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { enabled: false, public_key: '' } }));

    await registerWebPush();

    const serviceWorker = (globalThis.navigator as Navigator).serviceWorker;
    expect(serviceWorker.register).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  });

  it('registers nothing when subscribing fails', async () => {
    const subscribe = jest.fn(async () => {
      throw new Error('push denied');
    });
    // Replace the subscription manager on the live registration.
    const registration = await (globalThis.navigator as Navigator).serviceWorker.getRegistration();
    (registration as unknown as { pushManager: unknown }).pushManager = { subscribe };

    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/meta/push')) {
        return jsonResponse({ data: { enabled: true, public_key: VAPID_PUBLIC_KEY } });
      }
      return jsonResponse({ data: {} });
    });

    await expect(registerWebPush()).resolves.toBeUndefined();

    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  });
});

describe('unregisterWebPush', () => {
  beforeEach(() => {
    installServiceWorker();
    signIn();
  });

  afterEach(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    }
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('unsubscribes the browser subscription and deletes the stored token', async () => {
    const unsubscribe = jest.fn(async () => true);
    const registration = await (globalThis.navigator as Navigator).serviceWorker.getRegistration();
    (registration as unknown as { pushManager: unknown }).pushManager = {
      getSubscription: jest.fn(async () => ({ unsubscribe })),
    };
    (SecureStore.getItemAsync as unknown as jest.Mock).mockResolvedValue(
      JSON.stringify({ token: SUBSCRIPTION_JSON, platform: 'web', userId: 1 }),
    );
    (SecureStore.deleteItemAsync as unknown as jest.Mock).mockResolvedValue(undefined);
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(noContentResponse());

    await unregisterWebPush();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    expect(init?.method).toBe('DELETE');
    expect(JSON.parse(String(init?.body))).toEqual({ token: SUBSCRIPTION_JSON });
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(PUSH_TOKEN_KEY);
  });

  it('still deletes the stored token when the page has no registration', async () => {
    // Logout awaits this function, so it must not fall back to
    // `navigator.serviceWorker.ready`: that promise never resolves when nothing
    // was registered, which would trap the user in the session.
    const serviceWorker = (globalThis.navigator as Navigator).serviceWorker;
    (serviceWorker.getRegistration as jest.Mock).mockResolvedValue(undefined);
    Object.defineProperty(serviceWorker, 'ready', {
      value: new Promise<ServiceWorkerRegistration>(() => {}),
      configurable: true,
    });
    (SecureStore.getItemAsync as unknown as jest.Mock).mockResolvedValue(
      JSON.stringify({ token: SUBSCRIPTION_JSON, platform: 'web', userId: 1 }),
    );
    (SecureStore.deleteItemAsync as unknown as jest.Mock).mockResolvedValue(undefined);
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(noContentResponse());

    await expect(unregisterWebPush()).resolves.toBeUndefined();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(PUSH_TOKEN_KEY);
  });
});

describe('showWebNotification', () => {
  afterEach(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
    }
  });

  it('shows a notification through the service worker registration', async () => {
    const { registration } = installServiceWorker();

    await showWebNotification('Deadline soon', 'Applications close tomorrow');

    expect(registration.showNotification).toHaveBeenCalledWith('Deadline soon', {
      body: 'Applications close tomorrow',
    });
  });
});

describe('decodeVapidKey', () => {
  it('decodes a base64url key without padding into bytes', () => {
    expect(decodeVapidKey(VAPID_PUBLIC_KEY)).toEqual(DECODED_VAPID_KEY);
  });

  it('ignores characters outside the base64url alphabet', () => {
    expect(decodeVapidKey(`!${VAPID_PUBLIC_KEY}?`)).toEqual(DECODED_VAPID_KEY);
  });
});
