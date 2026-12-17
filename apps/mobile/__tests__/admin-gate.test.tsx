import React from 'react';
import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { AdminGate } from '../src/components/AdminGate';
import type { AuthUser } from '../src/api/types';
import { useAuthStore } from '../src/store/authStore';
import { renderApp } from '../src/test-utils/renderApp';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn(), setOptions: jest.fn() }),
}));

function admin(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 1,
    name: 'Admin',
    email: 'admin@example.com',
    role: 'admin',
    ...overrides,
  };
}

async function renderGate() {
  return renderApp(
    <AdminGate>
      <Text>secret console</Text>
    </AdminGate>,
  );
}

describe('AdminGate', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    mockNavigate.mockClear();
  });

  it('renders the screen for a signed-in admin', async () => {
    useAuthStore.setState({
      user: admin(),
      token: 'token',
      isAuthenticated: true,
    });

    const { getByText, queryByTestId } = await renderGate();

    expect(getByText('secret console')).toBeTruthy();
    expect(queryByTestId('admin-gate-forbidden')).toBeNull();
    expect(queryByTestId('admin-gate-signed-out')).toBeNull();
  });

  it('prompts a signed-out visitor to sign in', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });

    const { getByTestId, queryByText } = await renderGate();

    expect(queryByText('secret console')).toBeNull();
    expect(getByTestId('admin-gate-signed-out')).toBeTruthy();

    fireEvent.press(getByTestId('admin-gate-sign-in'));
    expect(mockNavigate).toHaveBeenCalledWith('Login');
  });

  it('refuses a signed-in non-admin', async () => {
    useAuthStore.setState({
      user: admin({ role: 'user', name: 'Reader', email: 'reader@example.com' }),
      token: 'token',
      isAuthenticated: true,
    });

    const { queryByText, getByTestId } = await renderGate();

    expect(queryByText('secret console')).toBeNull();
    expect(getByTestId('admin-gate-forbidden')).toBeTruthy();
  });
});
