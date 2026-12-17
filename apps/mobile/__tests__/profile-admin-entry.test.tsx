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

function mockProfileApi() {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ data: {} }));
}

describe('ProfileScreen admin entry', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('offers the console to a signed-in admin and navigates to it', async () => {
    useAuthStore.setState({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    mockProfileApi();

    const { getByTestId } = await renderApp(<ProfileScreen />);

    await waitFor(() => expect(getByTestId('profile-admin-console')).toBeTruthy());

    fireEvent.press(getByTestId('profile-admin-console'));
    expect(mockNavigate).toHaveBeenCalledWith('Admin');
  });

  it('hides the console from a signed-in non-admin', async () => {
    useAuthStore.setState({
      user: { id: 2, name: 'Reader', email: 'reader@example.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    mockProfileApi();

    const { queryByTestId } = await renderApp(<ProfileScreen />);

    expect(queryByTestId('profile-admin-console')).toBeNull();
  });

  it('hides the console from a guest', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { queryByTestId } = await renderApp(<ProfileScreen />);

    expect(queryByTestId('profile-admin-console')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
