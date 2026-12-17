import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminScrapeRunsScreen } from '../src/screens/admin/AdminScrapeRunsScreen';
import { AdminScrapeRunDetailScreen } from '../src/screens/admin/AdminScrapeRunDetailScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import type { AdminSource, ScrapeRun } from '../src/api/types';

const mockNavigate = jest.fn();
const mockReplace = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
    replace: mockReplace,
    setOptions: jest.fn(),
  }),
  useRoute: () => ({ params: { id: 7 }, key: 'AdminScrapeRunDetail' }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function source(id: number, name: string): AdminSource {
  return {
    id,
    name,
    url: `https://example.com/${id}`,
    country: 'Hungary',
    scraper_key: `key-${id}`,
    health_status: 'healthy',
    last_scraped_at: null,
    scrape_interval_minutes: 1440,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function run(overrides: Partial<ScrapeRun> = {}): ScrapeRun {
  return {
    id: 7,
    source_id: 1,
    status: 'success',
    started_at: '2026-12-17T08:00:00Z',
    finished_at: '2026-12-17T08:01:00Z',
    duration_ms: 60_000,
    fetched_count: 10,
    created_count: 2,
    updated_count: 5,
    skipped_count: 3,
    error: null,
    meta: { stale_count: 4 },
    created_at: '2026-12-17T08:00:00Z',
    updated_at: '2026-12-17T08:01:00Z',
    source: {
      id: 1,
      name: 'Stipendium Hungaricum',
      url: 'https://example.com/1',
      country: 'Hungary',
      health_status: 'healthy',
    },
    ...overrides,
  };
}

/**
 * Serves one page per `page` query parameter, so a test can assert that reaching
 * the end of the log actually asks for the next page.
 */
function mockPagedRuns(pages: ScrapeRun[][]) {
  const total = pages.reduce((sum, page) => sum + page.length, 0);
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/admin/sources')) {
      return jsonResponse({ data: [source(1, 'Stipendium Hungaricum')] });
    }
    if (url.includes('/admin/scrape-runs')) {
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

/** Routes the two list queries: `/admin/sources` and `/admin/scrape-runs`. */
function mockList(
  items: ScrapeRun[],
  sources: AdminSource[] = [source(1, 'Stipendium Hungaricum')],
) {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/admin/sources')) return jsonResponse({ data: sources });
    if (url.includes('/admin/scrape-runs')) {
      return jsonResponse({
        data: items,
        meta: {
          current_page: 1,
          from: 1,
          to: items.length,
          per_page: 50,
          last_page: 1,
          total: items.length,
        },
      });
    }
    throw new Error(`unexpected fetch: ${url}`);
  });
}

describe('AdminScrapeRunsScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockReplace.mockClear();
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

  it('renders a run with its source, status and counts', async () => {
    const fetchMock = mockList([run()]);

    const { getByTestId, getByText, getAllByText } = await renderApp(<AdminScrapeRunsScreen />);

    await waitFor(() => expect(getByTestId('run-7')).toBeTruthy());
    // The source name appears both in the filter chips and in the run row.
    expect(getAllByText('Stipendium Hungaricum')).toHaveLength(2);
    // "Success" labels both the filter chip and the row badge.
    expect(getAllByText('Berhasil')).toHaveLength(2);
    // The subtitle also carries the start time, so match on the counts part.
    expect(getByText(/10 diambil · 2 baru · 5 diperbarui · 3 dilewati/)).toBeTruthy();

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/sources');
    expect(String(fetchMock.mock.calls[1][0])).toContain('/api/v1/admin/scrape-runs');
  });

  it('filters by status and sends the parameter to the API', async () => {
    const fetchMock = mockList([run()]);

    const { getByTestId } = await renderApp(<AdminScrapeRunsScreen />);

    await waitFor(() => expect(getByTestId('run-filter-status-success')).toBeTruthy());
    fireEvent.press(getByTestId('run-filter-status-success'));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=success'))).toBe(
        true,
      ),
    );
  });

  it('opens the run detail when a row is pressed', async () => {
    mockList([run()]);

    const { getByTestId } = await renderApp(<AdminScrapeRunsScreen />);

    await waitFor(() => expect(getByTestId('run-7')).toBeTruthy());
    fireEvent.press(getByTestId('run-7'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminScrapeRunDetail', { id: 7 });
  });

  it('shows an empty state when nothing has run', async () => {
    mockList([]);

    const { getByTestId } = await renderApp(<AdminScrapeRunsScreen />);

    await waitFor(() => expect(getByTestId('runs-empty')).toBeTruthy());
  });

  it('fetches the next page when the end of the log is reached', async () => {
    const fetchMock = mockPagedRuns([[run({ id: 7 })], [run({ id: 8, status: 'failed' })]]);

    const { getByTestId, queryByTestId } = await renderApp(<AdminScrapeRunsScreen />);

    await waitFor(() => expect(getByTestId('run-7')).toBeTruthy());
    expect(queryByTestId('run-8')).toBeNull();

    fireEvent(getByTestId('runs-list'), 'onEndReached');

    await waitFor(() => expect(getByTestId('run-8')).toBeTruthy());
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('page=2'))).toBe(true);
  });
});

describe('AdminScrapeRunDetailScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockReplace.mockClear();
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

  it('shows the counts, stale total, duration and error', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      jsonResponse({
        data: run({ error: 'upstream timeout' }),
      }),
    );

    const { getByTestId, getByText } = await renderApp(<AdminScrapeRunDetailScreen />);

    await waitFor(() => expect(getByTestId('run-detail-status')).toBeTruthy());
    expect(getByTestId('run-metric-fetched')).toBeTruthy();
    expect(getByTestId('run-metric-created')).toBeTruthy();
    expect(getByTestId('run-metric-updated')).toBeTruthy();
    expect(getByTestId('run-metric-skipped')).toBeTruthy();
    expect(getByTestId('run-stale-count')).toBeTruthy();
    expect(getByText('60.000 ms')).toBeTruthy();
    expect(getByText('upstream timeout')).toBeTruthy();
    expect(String(getByTestId('run-again').props.accessibilityLabel)).toBe('Jalankan lagi');
  });

  it('re-runs the source and replaces the route with the new run', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/run')) {
        return jsonResponse({ data: { id: 99, source_id: 1, status: 'pending' } });
      }
      return jsonResponse({ data: run() });
    });

    const { getByTestId } = await renderApp(<AdminScrapeRunDetailScreen />);

    await waitFor(() => expect(getByTestId('run-again')).toBeTruthy());
    fireEvent.press(getByTestId('run-again'));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith('AdminScrapeRunDetail', { id: 99 }),
    );
  });
});
