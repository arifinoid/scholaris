import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';

import { listPushTokens, registerPushToken, unregisterPushToken } from '../src/api/pushTokens';
import type { PushToken } from '../src/api/types';
import { resolveNotificationRoute } from '../src/navigation/notificationNavigation';
import { syncPushRegistration, unregisterDevicePushToken } from '../src/notifications';
import { useAuthStore } from '../src/store/authStore';

const getItemAsyncMock = SecureStore.getItemAsync as unknown as jest.Mock;
const setItemAsyncMock = SecureStore.setItemAsync as unknown as jest.Mock;
const deleteItemAsyncMock = SecureStore.deleteItemAsync as unknown as jest.Mock;
const getExpoPushTokenAsyncMock = Notifications.getExpoPushTokenAsync as unknown as jest.Mock;
const getLastNotificationResponseMock =
  Notifications.getLastNotificationResponse as unknown as jest.Mock;

const PUSH_TOKEN_KEY = 'scholaris.push-token';
const expectedPlatform = Platform.OS === 'android' ? 'android' : 'ios';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function noContentResponse(): Response {
  return new Response(null, { status: 204 });
}

function pushToken(overrides: Partial<PushToken> = {}): PushToken {
  return {
    id: 1,
    token: 'expo-push-token',
    platform: 'ios',
    created_at: '2026-12-16T06:00:00Z',
    ...overrides,
  };
}

function storedTokenJson(token: string, userId = 1): string {
  return JSON.stringify({ token, platform: expectedPlatform, userId });
}

function signIn(userId = 1): void {
  useAuthStore.setState({
    user: { id: userId, name: 'Test User', email: 't@example.com', role: 'user' },
    token: 'secret-token',
    isAuthenticated: true,
  });
}

describe('push token API', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('registers a token through POST /me/push-tokens', async () => {
    signIn();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: pushToken() }));

    const result = await registerPushToken('expo-push-token', 'ios');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      token: 'expo-push-token',
      platform: 'ios',
    });
    expect(result.token).toBe('expo-push-token');
  });

  it('removes a token through DELETE /me/push-tokens', async () => {
    signIn();
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(noContentResponse());

    await unregisterPushToken('expo-push-token');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    expect(init?.method).toBe('DELETE');
    expect(JSON.parse(String(init?.body))).toEqual({ token: 'expo-push-token' });
  });

  it('lists the signed-in user tokens', async () => {
    signIn();
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ data: [pushToken(), pushToken({ id: 2, token: 'other' })] }),
      );

    const result = await listPushTokens();

    expect(result.map((item) => item.id)).toEqual([1, 2]);
  });
});

describe('push registration', () => {
  beforeEach(() => {
    getItemAsyncMock.mockResolvedValue(null);
    setItemAsyncMock.mockResolvedValue(undefined);
    deleteItemAsyncMock.mockResolvedValue(undefined);
    getExpoPushTokenAsyncMock.mockResolvedValue({ type: 'expo', data: 'expo-push-token' });
    getLastNotificationResponseMock.mockReturnValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('skips registration for guests', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    await syncPushRegistration();

    expect(getExpoPushTokenAsyncMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers the Expo token for a signed-in user and persists it', async () => {
    signIn();
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: pushToken() }));

    await syncPushRegistration();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      token: 'expo-push-token',
      platform: expectedPlatform,
    });
    expect(setItemAsyncMock).toHaveBeenCalledWith(
      PUSH_TOKEN_KEY,
      JSON.stringify({ token: 'expo-push-token', platform: expectedPlatform, userId: 1 }),
    );
  });

  it('does not re-register an unchanged token for the same user', async () => {
    signIn();
    getItemAsyncMock.mockResolvedValue(storedTokenJson('expo-push-token', 1));
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    await syncPushRegistration();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('re-registers the same device token for a different user', async () => {
    signIn(2);
    getItemAsyncMock.mockResolvedValue(storedTokenJson('expo-push-token', 1));
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: pushToken() }));

    await syncPushRegistration();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('unregisters the stored token on logout', async () => {
    signIn();
    getItemAsyncMock.mockResolvedValue(storedTokenJson('expo-push-token', 1));
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(noContentResponse());

    await unregisterDevicePushToken();

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/push-tokens');
    expect(init?.method).toBe('DELETE');
    expect(deleteItemAsyncMock).toHaveBeenCalledWith(PUSH_TOKEN_KEY);
  });

  it('still clears the stored token when the API rejects unregistration', async () => {
    signIn();
    getItemAsyncMock.mockResolvedValue(storedTokenJson('expo-push-token', 1));
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ message: 'nope' }, 404));

    await unregisterDevicePushToken();

    expect(deleteItemAsyncMock).toHaveBeenCalledWith(PUSH_TOKEN_KEY);
  });
});

describe('notification route resolution', () => {
  it('maps the backend application URL to ApplicationDetail', () => {
    expect(resolveNotificationRoute('/applications/12')).toEqual({
      name: 'ApplicationDetail',
      params: { id: 12 },
    });
  });

  it('maps scholarship URLs to Detail', () => {
    expect(resolveNotificationRoute('/scholarships/gks-undergraduate')).toEqual({
      name: 'Detail',
      params: { slug: 'gks-undergraduate' },
    });
  });

  it('maps tab URLs to Main', () => {
    expect(resolveNotificationRoute('/tracker')).toEqual({
      name: 'Main',
      params: { screen: 'Tracker' },
    });
  });

  it('ignores malformed or unknown URLs', () => {
    expect(resolveNotificationRoute('/applications/abc')).toBeNull();
    expect(resolveNotificationRoute('/applications/12/extra')).toBeNull();
    expect(resolveNotificationRoute('/unknown')).toBeNull();
  });
});
