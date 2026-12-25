import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import {
  AUTH_CALLBACK_PATH,
  buildGoogleAuthUrl,
  clearAuthFragment,
  parseAuthFragment,
  redirectToGoogleAuth,
} from '../src/auth/googleAuth';
import { AuthCallbackScreen } from '../src/screens/AuthCallbackScreen';
import { LoginScreen } from '../src/screens/LoginScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { syncPushRegistration } from '../src/notifications';
import { useAuthStore } from '../src/store/authStore';
import id from '../src/i18n/locales/id.json';
import type { AuthUser } from '../src/api/types';

const mockReset = jest.fn();
const mockReplaceState = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), reset: mockReset, goBack: jest.fn() }),
}));

jest.mock('../src/notifications', () => ({
  ...jest.requireActual('../src/notifications'),
  syncPushRegistration: jest.fn(async () => undefined),
}));

// Both screens call this hook; on web it touches `document`, which the native
// test environment does not provide.
jest.mock('../src/utils/useDocumentMeta', () => ({
  useDocumentMeta: jest.fn(),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const user: AuthUser = { id: 1, name: 'Google User', email: 'google@example.com', role: 'user' };
const token = 'a'.repeat(64);

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: id.auth_callback.error_cancelled,
  expired: id.auth_callback.error_expired,
  provider: id.auth_callback.error_provider,
  unverified: id.auth_callback.error_unverified,
};

const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;
const originalLocation = (window as { location?: unknown }).location;
const originalHistory = (window as { history?: unknown }).history;
const originalPlatformOS = Platform.OS;

function setWindowLocation(location: { origin: string; hash: string; assign?: jest.Mock }) {
  Object.defineProperty(window, 'location', {
    value: { pathname: '/auth/callback', search: '', ...location },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'history', {
    value: { replaceState: mockReplaceState },
    configurable: true,
    writable: true,
  });
}

function setPlatformOS(os: string) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
}

beforeEach(() => {
  // Keep `getApiBaseUrl()` deterministic: native tests use the default base.
  delete process.env.EXPO_PUBLIC_API_URL;
  jest.clearAllMocks();
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
});

afterEach(() => {
  jest.restoreAllMocks();
  setPlatformOS(originalPlatformOS);
  Object.defineProperty(window, 'location', {
    value: originalLocation,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'history', {
    value: originalHistory,
    configurable: true,
    writable: true,
  });
  useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
});

afterAll(() => {
  if (originalApiUrl !== undefined) process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
});

describe('buildGoogleAuthUrl', () => {
  it('targets /auth/google on the web origin with an encoded return_to', () => {
    const url = buildGoogleAuthUrl('https://app.example.com', '/api/v1');
    const parsed = new URL(url);

    expect(parsed.origin).toBe('https://app.example.com');
    expect(parsed.pathname).toBe('/auth/google');
    expect(parsed.searchParams.get('return_to')).toBe(
      `https://app.example.com${AUTH_CALLBACK_PATH}`,
    );
  });

  it('derives the origin from an absolute API base', () => {
    const url = buildGoogleAuthUrl('https://app.example.com', 'http://127.0.0.1:8000/api/v1');
    const parsed = new URL(url);

    expect(parsed.origin).toBe('http://127.0.0.1:8000');
    expect(parsed.pathname).toBe('/auth/google');
  });
});

describe('parseAuthFragment', () => {
  it('reads a token', () => {
    expect(parseAuthFragment(`#token=${token}`)).toEqual({ token, error: undefined });
  });

  it('reads an error code', () => {
    expect(parseAuthFragment('#error=expired')).toEqual({ token: undefined, error: 'expired' });
  });

  it('returns nothing for an empty fragment', () => {
    expect(parseAuthFragment('')).toEqual({ token: undefined, error: undefined });
  });
});

describe('clearAuthFragment', () => {
  it('rewrites the current entry without the fragment', () => {
    setWindowLocation({ origin: 'https://app.example.com', hash: `#token=${token}` });

    clearAuthFragment();

    expect(mockReplaceState).toHaveBeenCalledWith(null, '', '/auth/callback');
  });

  it('does nothing when the web history API is unavailable', () => {
    setWindowLocation({ origin: 'https://app.example.com', hash: '' });
    Object.defineProperty(window, 'history', { value: undefined, configurable: true });

    expect(() => clearAuthFragment()).not.toThrow();
    expect(mockReplaceState).not.toHaveBeenCalled();
  });
});

describe('AuthCallbackScreen', () => {
  it('stores the session from the fragment token and resets into Main', async () => {
    setWindowLocation({ origin: 'https://app.example.com', hash: `#token=${token}` });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: user }));

    await renderApp(<AuthCallbackScreen />);

    await waitFor(() => expect(useAuthStore.getState().isAuthenticated).toBe(true));
    expect(useAuthStore.getState().token).toBe(token);
    expect(useAuthStore.getState().user?.email).toBe(user.email);
    expect(syncPushRegistration).toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Main' }] });
    expect(mockReplaceState).toHaveBeenCalledWith(null, '', '/auth/callback');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me');
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${token}`);
  });

  it.each(Object.keys(ERROR_MESSAGES))('surfaces the localized message for #%s', async (code) => {
    setWindowLocation({ origin: 'https://app.example.com', hash: `#error=${code}` });
    const { getByTestId } = await renderApp(<AuthCallbackScreen />);

    const error = await waitFor(() => getByTestId('auth-callback-error'));
    expect(error.props.children).toBe(ERROR_MESSAGES[code]);
    expect(error.props.accessibilityRole).toBe('alert');
    expect(error.props.accessibilityLiveRegion).toBe('polite');
    expect(mockReset).toHaveBeenCalledWith({
      index: 1,
      routes: [{ name: 'Main' }, { name: 'Login', params: { notice: ERROR_MESSAGES[code] } }],
    });
    expect(mockReplaceState).toHaveBeenCalledWith(null, '', '/auth/callback');
  });

  it('sends the user back to Login when the token cannot be exchanged', async () => {
    setWindowLocation({ origin: 'https://app.example.com', hash: `#token=${token}` });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ message: 'Unauthenticated.' }, 401));

    const { getByTestId } = await renderApp(<AuthCallbackScreen />);

    const error = await waitFor(() => getByTestId('auth-callback-error'));
    expect(error.props.children).toBe(id.auth_callback.error_generic);
    expect(mockReset).toHaveBeenCalledWith({
      index: 1,
      routes: [
        { name: 'Main' },
        { name: 'Login', params: { notice: id.auth_callback.error_generic } },
      ],
    });
    expect(mockReplaceState).toHaveBeenCalledWith(null, '', '/auth/callback');
  });

  it('falls back to a generic message when the fragment is empty', async () => {
    setWindowLocation({ origin: 'https://app.example.com', hash: '' });
    const { getByTestId } = await renderApp(<AuthCallbackScreen />);

    const error = await waitFor(() => getByTestId('auth-callback-error'));
    expect(error.props.children).toBe(id.auth_callback.error_generic);
    expect(mockReplaceState).toHaveBeenCalledWith(null, '', '/auth/callback');
  });
});

describe('LoginScreen Google button', () => {
  it('still shows the unavailable notice on native', async () => {
    const { getByTestId } = await renderApp(<LoginScreen />);

    fireEvent.press(getByTestId('login-google'));

    const notice = await waitFor(() => getByTestId('login-notice'));
    expect(notice.props.children).toBe(id.login.google_unavailable);
    expect(notice.props.accessibilityRole).toBe('alert');
    expect(notice.props.accessibilityLiveRegion).toBe('polite');
  });

  it('redirects the page to the API Google endpoint on web', () => {
    // Rendering the screen with `Platform.OS === 'web'` pulls in gluestack's
    // DOM path, which the native test environment cannot provide; the button
    // only calls this helper.
    setPlatformOS('web');
    const assign = jest.fn();
    setWindowLocation({ origin: 'https://app.example.com', hash: '', assign });

    redirectToGoogleAuth();

    expect(assign).toHaveBeenCalledWith(
      'https://app.example.com/auth/google?return_to=https%3A%2F%2Fapp.example.com%2Fauth%2Fcallback',
    );
  });
});
