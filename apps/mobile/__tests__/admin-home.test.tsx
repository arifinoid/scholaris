import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminHomeScreen } from '../src/screens/admin/AdminHomeScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn(), setOptions: jest.fn() }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockPendingReports(total: number) {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue(
    jsonResponse({
      data: [],
      meta: {
        current_page: 1,
        from: 0,
        to: 0,
        per_page: 1,
        last_page: 0,
        total,
      },
    }),
  );
}

describe('AdminHomeScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    useAuthStore.setState({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' },
      token: 'secret-token',
      isAuthenticated: true,
    });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('lists the four admin jobs', async () => {
    mockPendingReports(0);

    const { getByTestId, getByText } = await renderApp(<AdminHomeScreen />);

    await waitFor(() => expect(getByTestId('admin-nav-scholarships')).toBeTruthy());
    expect(getByTestId('admin-nav-sources')).toBeTruthy();
    expect(getByTestId('admin-nav-scrape-runs')).toBeTruthy();
    expect(getByTestId('admin-nav-reports')).toBeTruthy();
    expect(getByText('Beasiswa')).toBeTruthy();
  });

  it('shows the pending report count and navigates on a row press', async () => {
    const fetchMock = mockPendingReports(7);

    const { getByTestId, getByText } = await renderApp(<AdminHomeScreen />);

    await waitFor(() => expect(getByTestId('admin-nav-reports-badge')).toBeTruthy());
    expect(getByText('7')).toBeTruthy();

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/reports?status=pending');

    fireEvent.press(getByTestId('admin-nav-scrape-runs'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminScrapeRuns');
  });

  it('renders the gate for a signed-in non-admin', async () => {
    useAuthStore.setState({
      user: { id: 2, name: 'Reader', email: 'reader@example.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { getByTestId, queryByTestId } = await renderApp(<AdminHomeScreen />);

    expect(getByTestId('admin-gate-forbidden')).toBeTruthy();
    expect(queryByTestId('admin-nav-scholarships')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
