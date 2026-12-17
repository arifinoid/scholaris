import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminReportsScreen } from '../src/screens/admin/AdminReportsScreen';
import { AdminReportDetailScreen } from '../src/screens/admin/AdminReportDetailScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import type { AdminReport, Scholarship } from '../src/api/types';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    replace: jest.fn(),
    setOptions: jest.fn(),
  }),
  useRoute: () => ({ params: { id: 12 }, key: 'AdminReportDetail' }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function report(overrides: Partial<AdminReport> = {}): AdminReport {
  return {
    id: 12,
    user_id: 3,
    scholarship_id: 7,
    field: 'deadline_at',
    message: 'The deadline shown is one year out of date.',
    status: 'pending',
    reviewed_by: null,
    created_at: '2026-12-17T08:00:00Z',
    updated_at: '2026-12-17T08:00:00Z',
    user: { id: 3, name: 'Rina' },
    scholarship: {
      id: 7,
      slug: 'test-scheme',
      name: 'Test Scheme',
      provider: 'Test Provider',
      country: 'Testland',
      level: 's2',
      funding: 'partial',
      status: 'open',
      deadline_at: '2027-01-31T00:00:00Z',
      url: null,
      source: null,
    },
    ...overrides,
  };
}

function scholarship(overrides: Partial<Scholarship> = {}): Scholarship {
  return {
    id: 7,
    slug: 'test-scheme',
    name: 'Test Scheme',
    provider: 'Test Provider',
    country: 'Testland',
    level: 's2',
    funding: 'partial',
    status: 'open',
    deadline_at: '2027-01-31T00:00:00Z',
    announced_at: null,
    duration: null,
    language: null,
    eligibility_summary: null,
    benefits: null,
    url: null,
    stale_flag: false,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function paginated(items: AdminReport[]) {
  return {
    data: items,
    meta: {
      current_page: 1,
      from: items.length ? 1 : 0,
      to: items.length,
      per_page: 50,
      last_page: 1,
      total: items.length,
    },
  };
}

/**
 * Serves one page per `page` query parameter, so a test can assert that reaching
 * the end of the queue actually asks for the next page.
 */
function mockPagedReports(pages: AdminReport[][]) {
  const total = pages.reduce((sum, page) => sum + page.length, 0);
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/admin/scholarships/')) return jsonResponse({ data: scholarship() });
    if (/\/admin\/reports\/\d+/.test(url)) return jsonResponse({ data: report() });
    if (url.includes('/admin/reports')) {
      const page = Number(new URL(url, 'http://localhost').searchParams.get('page') ?? 1);
      const items = pages[page - 1] ?? [];
      return jsonResponse({
        data: items,
        meta: {
          current_page: page,
          from: items.length ? 1 : null,
          to: items.length,
          per_page: 50,
          last_page: pages.length,
          total,
        },
      });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });
}

/** Routes `/admin/reports`, `/admin/reports/{id}` and `/admin/scholarships/{id}`. */
function mockReports(items: AdminReport[], detail: AdminReport = report(), row?: Scholarship) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/admin/scholarships/')) return jsonResponse({ data: row ?? scholarship() });
    if (/\/admin\/reports\/\d+/.test(url)) return jsonResponse({ data: detail });
    if (url.includes('/admin/reports')) return jsonResponse(paginated(items));
    throw new Error(`unexpected fetch: ${url}`);
  });
}

describe('AdminReportsScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockGoBack.mockClear();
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

  it('opens on the pending queue and renders each report', async () => {
    const fetchMock = mockReports([report()]);

    const { getByTestId, getByText, getAllByText } = await renderApp(<AdminReportsScreen />);

    await waitFor(() => expect(getByTestId('report-12')).toBeTruthy());
    expect(getByText('Test Scheme')).toBeTruthy();
    expect(getByText('Dilaporkan oleh Rina')).toBeTruthy();
    expect(getByText(/Batas akhir/)).toBeTruthy();
    // "Pending" labels both the active filter chip and the row badge.
    expect(getAllByText('Menunggu')).toHaveLength(2);

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/reports?status=pending');
  });

  it('refetches with the selected status', async () => {
    const fetchMock = mockReports([report()]);

    const { getByTestId } = await renderApp(<AdminReportsScreen />);

    await waitFor(() => expect(getByTestId('report-filter-approved')).toBeTruthy());
    fireEvent.press(getByTestId('report-filter-approved'));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=approved'))).toBe(
        true,
      ),
    );
  });

  it('opens the report when a card is pressed', async () => {
    mockReports([report()]);

    const { getByTestId } = await renderApp(<AdminReportsScreen />);

    await waitFor(() => expect(getByTestId('report-12')).toBeTruthy());
    fireEvent.press(getByTestId('report-12'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminReportDetail', { id: 12 });
  });

  it('shows an empty state when the queue is clear', async () => {
    mockReports([]);

    const { getByTestId } = await renderApp(<AdminReportsScreen />);

    await waitFor(() => expect(getByTestId('reports-empty')).toBeTruthy());
  });

  it('fetches the next page when the end of the queue is reached', async () => {
    const fetchMock = mockPagedReports([
      [report({ id: 12 })],
      [report({ id: 13, field: 'url', message: 'The link is broken.' })],
    ]);

    const { getByTestId, queryByTestId } = await renderApp(<AdminReportsScreen />);

    await waitFor(() => expect(getByTestId('report-12')).toBeTruthy());
    expect(queryByTestId('report-13')).toBeNull();

    fireEvent(getByTestId('reports-list'), 'onEndReached');

    await waitFor(() => expect(getByTestId('report-13')).toBeTruthy());
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true);
  });
});

describe('AdminReportDetailScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockGoBack.mockClear();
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

  it('shows the flagged field, the live value and the message', async () => {
    mockReports([], report());

    const { getByTestId, getByText } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByTestId('report-detail-status')).toBeTruthy());
    expect(getByText('Batas akhir')).toBeTruthy();
    expect(getByText('31 Januari 2027')).toBeTruthy();
    expect(getByText('The deadline shown is one year out of date.')).toBeTruthy();
    expect(getByTestId('report-approve')).toBeTruthy();
    expect(getByTestId('report-reject')).toBeTruthy();
  });

  it('approves a report in one step', async () => {
    const fetchMock = mockReports([], report());

    const { getByTestId } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByTestId('report-approve')).toBeTruthy());
    fireEvent.press(getByTestId('report-approve'));

    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith('/api/v1/admin/reports/12') &&
          (init as RequestInit | undefined)?.method === 'PATCH' &&
          JSON.parse(String((init as RequestInit).body)).status === 'approved',
      ),
    ).toBe(true);
  });

  it('rejects only after the inline confirmation', async () => {
    const fetchMock = mockReports([], report());

    const { getByTestId } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByTestId('report-reject')).toBeTruthy());
    fireEvent.press(getByTestId('report-reject'));

    expect(
      fetchMock.mock.calls.some(
        ([, init]) => (init as RequestInit | undefined)?.method === 'PATCH',
      ),
    ).toBe(false);

    await waitFor(() => expect(getByTestId('report-reject-confirm')).toBeTruthy());
    fireEvent.press(getByTestId('report-reject-confirm'));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([, init]) =>
            (init as RequestInit | undefined)?.method === 'PATCH' &&
            JSON.parse(String((init as RequestInit).body)).status === 'rejected',
        ),
      ).toBe(true),
    );
  });

  it('cancelling the reject sends nothing', async () => {
    const fetchMock = mockReports([], report());

    const { getByTestId } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByTestId('report-reject')).toBeTruthy());
    fireEvent.press(getByTestId('report-reject'));
    await waitFor(() => expect(getByTestId('report-reject-cancel')).toBeTruthy());
    fireEvent.press(getByTestId('report-reject-cancel'));

    expect(
      fetchMock.mock.calls.some(
        ([, init]) => (init as RequestInit | undefined)?.method === 'PATCH',
      ),
    ).toBe(false);
  });

  it("renders the reporter's name but never their account email", async () => {
    // The admin API projects only `id` and `name`. The email is forced back in
    // here so the test still fails if the screen ever renders it again.
    const detail = report();
    detail.user = { id: 3, name: 'Rina', email: 'rina@example.com' } as AdminReport['user'];
    mockReports([], detail);

    const { getByText, queryByText } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByText('Dilaporkan oleh Rina')).toBeTruthy());
    expect(queryByText('rina@example.com')).toBeNull();
  });

  it('hides the actions once the report is reviewed', async () => {
    mockReports([], report({ status: 'approved', reviewed_by: 1 }));

    const { getByTestId, queryByTestId } = await renderApp(<AdminReportDetailScreen />);

    await waitFor(() => expect(getByTestId('report-detail-status')).toBeTruthy());
    expect(queryByTestId('report-approve')).toBeNull();
    expect(queryByTestId('report-reject')).toBeNull();
    expect(getByTestId('report-message')).toBeTruthy();
  });
});
