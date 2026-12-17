import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';

import {
  fetchNotifications,
  markNotificationRead,
  notificationKeys,
} from '../src/api/notifications';
import type { AppNotification } from '../src/api/types';
import { initNotifications } from '../src/notifications';
import { NotificationCenterScreen } from '../src/screens/NotificationCenterScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 4,
    kind: 'deadline',
    title: 'Deadline in 7 days',
    body: 'Stipendium Hungaricum closes on 15 Jan 2026.',
    read_at: null,
    created_at: '2026-12-16T06:00:00Z',
    ...overrides,
  };
}

function listResponse(items: AppNotification[], unreadCount = 0): Response {
  return jsonResponse({
    data: items,
    meta: {
      current_page: 1,
      from: items.length ? 1 : null,
      to: items.length ? items.length : null,
      per_page: 20,
      last_page: 1,
      total: items.length,
      unread_count: unreadCount,
    },
  });
}

describe('notifications API', () => {
  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('exposes the query key factory from the contract', () => {
    expect(notificationKeys.all).toEqual(['notifications']);
    expect(notificationKeys.list({ page: 1 })).toEqual(['notifications', 'list', { page: 1 }]);
    expect(notificationKeys.detail(4)).toEqual(['notifications', 'detail', 4]);
  });

  it('fetches the paginated /me/notifications list with filters', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(listResponse([notification()], 1));

    const result = await fetchNotifications({ page: 2, per_page: 20, read: false });

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('/api/v1/me/notifications?');
    expect(url).toContain('page=2');
    expect(url).toContain('per_page=20');
    expect(url).toContain('read=false');
    expect(result.data[0].id).toBe(4);
    expect(result.meta.unread_count).toBe(1);
  });

  it('marks a notification read through the API and unwraps the envelope', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: notification({ read_at: '2026-12-16T07:00:00Z' }) }));

    const result = await markNotificationRead(4);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/me/notifications/4/read');
    expect(init?.method).toBe('POST');
    expect(result.read_at).toBe('2026-12-16T07:00:00Z');
  });
});

describe('NotificationCenterScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    useAuthStore.setState({
      user: { id: 1, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('shows a sign-in prompt for guests instead of fetching', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { getByTestId } = await renderApp(<NotificationCenterScreen />);

    expect(getByTestId('notifications-guest')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('routes guests to Login', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.spyOn(globalThis, 'fetch');

    const { getByTestId } = await renderApp(<NotificationCenterScreen />);
    fireEvent.press(getByTestId('notifications-login'));

    expect(mockNavigate).toHaveBeenCalledWith('Login');
  });

  it('renders a loading state', async () => {
    jest.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => undefined));

    const { getByTestId } = await renderApp(<NotificationCenterScreen />);

    expect(getByTestId('notifications-loading')).toBeTruthy();
  });

  it('renders the empty state', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(listResponse([]));

    const { getByTestId } = await renderApp(<NotificationCenterScreen />);

    await waitFor(() => expect(getByTestId('notifications-empty')).toBeTruthy());
  });

  it('renders an error state and retries', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'boom' }, 500))
      .mockResolvedValue(listResponse([]));

    const { getByTestId } = await renderApp(<NotificationCenterScreen />);

    await waitFor(() => expect(getByTestId('notifications-error')).toBeTruthy());
    fireEvent.press(getByTestId('notifications-retry'));

    await waitFor(() => expect(getByTestId('notifications-empty')).toBeTruthy());
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });

  it('styles unread notifications and marks them read on tap', async () => {
    let read = false;
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/read')) {
          read = true;
          return jsonResponse({ data: notification({ read_at: '2026-12-16T07:00:00Z' }) });
        }
        const items = read ? [notification({ read_at: '2026-12-16T07:00:00Z' })] : [notification()];
        return listResponse(items, read ? 0 : 1);
      });

    const { getByTestId, queryByTestId, getByText } = await renderApp(<NotificationCenterScreen />);

    await waitFor(() => expect(getByTestId('notification-4')).toBeTruthy());
    expect(getByTestId('notification-unread-4')).toBeTruthy();
    expect(getByText('Deadline in 7 days')).toBeTruthy();

    fireEvent.press(getByTestId('notification-4'));

    await waitFor(() => {
      const posted = fetchMock.mock.calls.some(
        ([input, init]) =>
          String(input).includes('/me/notifications/4/read') && init?.method === 'POST',
      );
      expect(posted).toBe(true);
    });

    await waitFor(() => expect(queryByTestId('notification-unread-4')).toBeNull());
  });

  it('renders already-read notifications without an unread marker', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        listResponse([notification({ id: 5, read_at: '2026-12-16T07:00:00Z' })], 0),
      );

    const { getByTestId, queryByTestId } = await renderApp(<NotificationCenterScreen />);

    await waitFor(() => expect(getByTestId('notification-5')).toBeTruthy());
    expect(queryByTestId('notification-unread-5')).toBeNull();
  });
});

describe('initNotifications on web', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('does not touch expo-notifications', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    await initNotifications();

    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.setNotificationHandler).not.toHaveBeenCalled();
    expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(Notifications.addNotificationResponseReceivedListener).not.toHaveBeenCalled();
    expect(Notifications.getLastNotificationResponse).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
