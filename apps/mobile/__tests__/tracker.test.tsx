import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import type { UserApplication } from '../src/api/types';
import { TrackerScreen } from '../src/screens/TrackerScreen';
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

function application(overrides: Partial<UserApplication> = {}): UserApplication {
  return {
    id: 7,
    status: 'documents',
    current_step: 2,
    notes: 'waiting on diploma',
    applied_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-16T04:00:00Z',
    scholarship: {
      id: 3,
      slug: 'stipendium-hungaricum',
      name: 'Stipendium Hungaricum',
      provider: 'Hungarian Government',
      country: 'Hungary',
      level: 's1',
      funding: 'fully',
      status: 'open',
      deadline_at: '2026-01-15T00:00:00Z',
      url: 'https://example.com',
      source: null,
    },
    progress: { total: 4, ready: 2, uploaded: 1, missing: 1, draft: 0 },
    ...overrides,
  };
}

function listResponse(items: UserApplication[]): Response {
  return jsonResponse({
    data: items,
    meta: {
      current_page: 1,
      from: items.length ? 1 : null,
      to: items.length ? items.length : null,
      per_page: 15,
      last_page: 1,
      total: items.length,
    },
  });
}

describe('TrackerScreen', () => {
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

    const { getByTestId } = await renderApp(<TrackerScreen />);

    expect(getByTestId('tracker-guest')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('routes guests to Login', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.spyOn(globalThis, 'fetch');

    const { getByTestId } = await renderApp(<TrackerScreen />);
    fireEvent.press(getByTestId('tracker-login'));

    expect(mockNavigate).toHaveBeenCalledWith('Login');
  });

  it('renders a loading state', async () => {
    jest.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => undefined));

    const { getByTestId } = await renderApp(<TrackerScreen />);

    expect(getByTestId('tracker-loading')).toBeTruthy();
  });

  it('renders the empty state', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(listResponse([]));

    const { getByTestId } = await renderApp(<TrackerScreen />);

    await waitFor(() => expect(getByTestId('tracker-empty')).toBeTruthy());
  });

  it('renders an error state and retries', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'boom' }, 500))
      .mockResolvedValue(listResponse([]));

    const { getByTestId } = await renderApp(<TrackerScreen />);

    await waitFor(() => expect(getByTestId('tracker-error')).toBeTruthy());
    fireEvent.press(getByTestId('tracker-retry'));

    await waitFor(() => expect(getByTestId('tracker-empty')).toBeTruthy());
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });

  it('renders applications with progress and navigates to the detail', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(listResponse([application()]));

    const { getByTestId, getByText } = await renderApp(<TrackerScreen />);

    await waitFor(() => expect(getByTestId('application-7')).toBeTruthy());
    expect(getByText('Stipendium Hungaricum')).toBeTruthy();
    expect(getByText('Progres dokumen: 3/4 dokumen siap')).toBeTruthy();

    fireEvent.press(getByTestId('application-7'));
    expect(mockNavigate).toHaveBeenCalledWith('ApplicationDetail', { id: 7 });
  });
});
