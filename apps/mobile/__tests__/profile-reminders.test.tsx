import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { ProfileScreen } from '../src/screens/ProfileScreen';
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

const profile = {
  id: 1,
  name: 'Test User',
  email: 't@example.com',
  role: 'user' as const,
  locale: 'id',
  reminders_enabled: true,
  reminder_offsets: [720, 168, 24, 0],
};

function mockProfileApi() {
  return jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/auth/logout')) {
        return jsonResponse({ message: 'logged out' });
      }
      if (init?.method === 'PATCH' && url.includes('/api/v1/me')) {
        Object.assign(profile, JSON.parse(String(init.body)));
      }
      return jsonResponse({ data: { ...profile } });
    });
}

describe('ProfileScreen reminder settings', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    profile.locale = 'id';
    profile.reminders_enabled = true;
    profile.reminder_offsets = [720, 168, 24, 0];
    useAuthStore.setState({
      user: { id: 1, name: 'Test User', email: 't@example.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('renders the reminder settings from the profile', async () => {
    mockProfileApi();

    const { getByTestId, getByText } = await renderApp(<ProfileScreen />);

    await waitFor(() => expect(getByTestId('reminders-enabled-switch')).toBeTruthy());
    expect(getByText('Pengingat batas akhir')).toBeTruthy();
    expect(getByText('Waktu pengingat')).toBeTruthy();
    expect(getByTestId('reminders-enabled-switch').props.value).toBe(true);
    expect(getByTestId('offset-720').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(getByTestId('offset-0').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('persists the reminders enable switch through PATCH /me', async () => {
    const fetchMock = mockProfileApi();

    const { getByTestId } = await renderApp(<ProfileScreen />);
    await waitFor(() => expect(getByTestId('reminders-enabled-switch')).toBeTruthy());

    fireEvent(getByTestId('reminders-enabled-switch'), 'onValueChange', false);

    await waitFor(() => {
      const patched = fetchMock.mock.calls.some(([input, init]) => {
        const url = String(input);
        return (
          init?.method === 'PATCH' &&
          url.includes('/api/v1/me') &&
          JSON.parse(String(init.body)).reminders_enabled === false
        );
      });
      expect(patched).toBe(true);
    });
  });

  it('persists an offset preset change through PATCH /me', async () => {
    const fetchMock = mockProfileApi();

    const { getByTestId } = await renderApp(<ProfileScreen />);
    await waitFor(() => expect(getByTestId('offset-720')).toBeTruthy());

    fireEvent.press(getByTestId('offset-720'));

    await waitFor(() => {
      const patched = fetchMock.mock.calls.some(([input, init]) => {
        const url = String(input);
        return (
          init?.method === 'PATCH' &&
          url.includes('/api/v1/me') &&
          JSON.stringify(JSON.parse(String(init.body)).reminder_offsets) ===
            JSON.stringify([168, 24, 0])
        );
      });
      expect(patched).toBe(true);
    });
  });

  it('keeps the locale switch working', async () => {
    const fetchMock = mockProfileApi();

    const { getByTestId } = await renderApp(<ProfileScreen />);
    await waitFor(() => expect(getByTestId('language-en')).toBeTruthy());

    fireEvent.press(getByTestId('language-en'));

    await waitFor(() => {
      const patched = fetchMock.mock.calls.some(([input, init]) => {
        const url = String(input);
        return (
          init?.method === 'PATCH' &&
          url.includes('/api/v1/me') &&
          JSON.parse(String(init.body)).locale === 'en'
        );
      });
      expect(patched).toBe(true);
    });
  });

  it('hides reminder settings for guests', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { queryByTestId, getByTestId } = await renderApp(<ProfileScreen />);

    expect(getByTestId('profile-login')).toBeTruthy();
    expect(queryByTestId('reminders-enabled-switch')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
