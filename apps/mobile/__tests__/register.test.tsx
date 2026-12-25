import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { getStateFromPath } from '@react-navigation/native';

import { linking } from '../src/navigation/AppNavigator';
import { LoginScreen } from '../src/screens/LoginScreen';
import { RegisterScreen } from '../src/screens/RegisterScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import { layout } from '../src/theme/tokens';
import id from '../src/i18n/locales/id.json';
import type { AuthUser } from '../src/api/types';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockReset = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    reset: mockReset,
  }),
}));

jest.mock('../src/notifications', () => ({
  ...jest.requireActual('../src/notifications'),
  syncPushRegistration: jest.fn(async () => undefined),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const user: AuthUser = { id: 1, name: 'New User', email: 'new@example.com', role: 'user' };
const session = { user, token: 'new-token' };

type Queries = Awaited<ReturnType<typeof renderApp>>;

async function fillValidForm(getByTestId: Queries['getByTestId']) {
  await fireEvent.changeText(getByTestId('register-name'), 'New User');
  await fireEvent.changeText(getByTestId('register-email'), 'new@example.com');
  await fireEvent.changeText(getByTestId('register-password'), 'password123');
  await fireEvent.changeText(getByTestId('register-password-confirmation'), 'password123');
}

function resolvedStyle(style: unknown): Record<string, unknown> {
  const resolved = typeof style === 'function' ? style({ pressed: false }) : style;
  return StyleSheet.flatten(resolved) ?? {};
}

describe('RegisterScreen', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    mockNavigate.mockClear();
    mockGoBack.mockClear();
    mockReset.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('renders the four fields and the submit button', async () => {
    const { getByTestId } = await renderApp(<RegisterScreen />);

    expect(getByTestId('register-name')).toBeTruthy();
    expect(getByTestId('register-email')).toBeTruthy();
    expect(getByTestId('register-password')).toBeTruthy();
    expect(getByTestId('register-password-confirmation')).toBeTruthy();
    expect(getByTestId('register-submit')).toBeTruthy();
  });

  it('blocks an empty submit and shows a validation error without calling the API', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(session, 201));
    const { getByTestId, getByText } = await renderApp(<RegisterScreen />);

    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(getByText(id.register.error_name_required)).toBeTruthy());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('blocks a mismatched password confirmation', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(session, 201));
    const { getByTestId, getByText } = await renderApp(<RegisterScreen />);

    await fireEvent.changeText(getByTestId('register-name'), 'New User');
    await fireEvent.changeText(getByTestId('register-email'), 'new@example.com');
    await fireEvent.changeText(getByTestId('register-password'), 'password123');
    await fireEvent.changeText(getByTestId('register-password-confirmation'), 'different');
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(getByText(id.register.error_password_match)).toBeTruthy());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers, stores the session, and resets the stack into the app', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(session, 201));
    const { getByTestId } = await renderApp(<RegisterScreen />);

    await fillValidForm(getByTestId);
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(useAuthStore.getState().isAuthenticated).toBe(true));
    expect(useAuthStore.getState().token).toBe('new-token');
    expect(useAuthStore.getState().user?.email).toBe('new@example.com');

    expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'Main' }] });
    expect(mockGoBack).not.toHaveBeenCalled();

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/auth/register');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'New User',
      email: 'new@example.com',
      password: 'password123',
      password_confirmation: 'password123',
    });
  });

  it('surfaces a duplicate-email 422 on the email field', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        {
          message: 'The email has already been taken.',
          errors: { email: ['The email has already been taken.'] },
        },
        422,
      ),
    );
    const { getByTestId, getByText } = await renderApp(<RegisterScreen />);

    await fillValidForm(getByTestId);
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(getByText(id.register.error_email_taken)).toBeTruthy());
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('surfaces the generic error on a 500 response', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ message: 'Server error' }, 500));
    const { getByTestId, getByText } = await renderApp(<RegisterScreen />);

    await fillValidForm(getByTestId);
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(getByText(id.register.error_generic)).toBeTruthy());
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('surfaces the generic error when the network fails', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
    const { getByTestId, getByText } = await renderApp(<RegisterScreen />);

    await fillValidForm(getByTestId);
    await fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => expect(getByText(id.register.error_generic)).toBeTruthy());
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('exposes the sign-in link with a 44px touch target', async () => {
    const { getByTestId } = await renderApp(<RegisterScreen />);
    const link = getByTestId('register-signin-link');

    expect(link.props.accessibilityRole).toBe('link');
    expect(resolvedStyle(link.props.style).minHeight).toBe(layout.minTouchTarget);
  });
});

describe('LoginScreen register link', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('navigates to Register when the footer link is pressed', async () => {
    const { getByTestId } = await renderApp(<LoginScreen />);

    await fireEvent.press(getByTestId('login-register-link'));

    expect(mockNavigate).toHaveBeenCalledWith('Register');
  });

  it('exposes the link role and a 44px touch target', async () => {
    const { getByTestId } = await renderApp(<LoginScreen />);
    const link = getByTestId('login-register-link');

    expect(link.props.accessibilityRole).toBe('link');
    expect(resolvedStyle(link.props.style).minHeight).toBe(layout.minTouchTarget);
  });
});

describe('Register deep link', () => {
  it('maps /register to the Register screen', () => {
    const state = getStateFromPath('/register', linking.config);
    const index = typeof state?.index === 'number' ? state.index : (state?.routes.length ?? 1) - 1;

    expect(state?.routes[index]?.name).toBe('Register');
  });
});
