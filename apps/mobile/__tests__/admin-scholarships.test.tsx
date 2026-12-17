import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminScholarshipEditScreen } from '../src/screens/admin/AdminScholarshipEditScreen';
import { AdminScholarshipsScreen } from '../src/screens/admin/AdminScholarshipsScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import type { AdminSource, Scholarship } from '../src/api/types';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockReplace = jest.fn();
const mockRoute = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    replace: mockReplace,
    setOptions: jest.fn(),
  }),
  useRoute: () => mockRoute(),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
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
    duration: '4 years',
    language: 'English',
    eligibility_summary: 'Open to all nationals.',
    benefits: 'Tuition\nMonthly stipend',
    url: 'https://example.com',
    source_id: 1,
    stale_flag: false,
    verified_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function source(overrides: Partial<AdminSource> = {}): AdminSource {
  return {
    id: 1,
    name: 'Stipendium Hungaricum',
    url: 'https://example.com/hungaricum',
    country: 'Hungary',
    scraper_key: 'stipendium-hungaricum',
    health_status: 'healthy',
    last_scraped_at: '2026-12-17T08:00:00Z',
    scrape_interval_minutes: 1440,
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function paginated(items: Scholarship[]) {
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

type Handler = (url: string, init?: RequestInit) => Promise<Response>;

/** Routes the admin console endpoints the scholarships screens call. */
function mockConsole(handler: Handler) {
  return jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) =>
      handler(String(input), init)) as typeof fetch);
}

/** The default GET routing: list, row, sources and the three nested sections. */
function readConsole(items: Scholarship[], row: Scholarship = scholarship()) {
  return mockConsole(async (url) => {
    if (/\/admin\/scholarships\/\d+\/(documents|steps|timeline)/.test(url)) {
      return jsonResponse({ data: [] });
    }
    if (/\/admin\/scholarships\/\d+/.test(url)) return jsonResponse({ data: row });
    if (url.includes('/admin/sources')) return jsonResponse({ data: [source()] });
    if (url.includes('/admin/scholarships')) return jsonResponse(paginated(items));
    throw new Error(`unexpected fetch: ${url}`);
  });
}

function authenticatedAdmin() {
  useAuthStore.setState({
    user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'admin' },
    token: 'secret-token',
    isAuthenticated: true,
  });
}

describe('AdminScholarshipsScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockRoute.mockReturnValue({ params: {}, key: 'AdminScholarships' });
    authenticatedAdmin();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('lists scholarships with their status, staleness and deadline', async () => {
    const fetchMock = readConsole([
      scholarship(),
      scholarship({
        id: 8,
        name: 'Stale Scheme',
        provider: 'Other Provider',
        country: 'Otherland',
        level: 's1',
        status: 'closed',
        stale_flag: true,
        deadline_at: null,
      }),
    ]);

    const { getByTestId, getByText } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarship-7')).toBeTruthy());
    expect(getByTestId('scholarship-8')).toBeTruthy();
    expect(getByText('Test Scheme')).toBeTruthy();
    expect(getByText('Test Provider')).toBeTruthy();
    expect(getByText('Otherland · S1')).toBeTruthy();
    expect(getByText(/31 Jan 2027/)).toBeTruthy();
    expect(getByTestId('scholarship-stale-8')).toBeTruthy();
    expect(getByText('2 beasiswa')).toBeTruthy();

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/scholarships');
  });

  it('refetches with the selected status filter', async () => {
    const fetchMock = readConsole([scholarship()]);

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarship-filter-draft')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-filter-draft'));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('status=draft'))).toBe(true),
    );
  });

  it('debounces the search box', async () => {
    const fetchMock = readConsole([scholarship()]);

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarship-search')).toBeTruthy());
    await fireEvent.changeText(getByTestId('scholarship-search'), 'Hungar');

    await waitFor(
      () =>
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=Hungar'))).toBe(true),
      { timeout: 2000 },
    );
  });

  it('opens a scholarship in the editor', async () => {
    readConsole([scholarship()]);

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarship-7')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-7'));

    expect(mockNavigate).toHaveBeenCalledWith('AdminScholarshipEdit', { id: 7 });
  });

  it('opens an empty editor for a new scholarship', async () => {
    readConsole([]);

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarship-add')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-add'));

    expect(mockNavigate).toHaveBeenCalledWith('AdminScholarshipEdit', {});
  });

  it('offers a retry when the list fails to load', async () => {
    let fail = true;
    let calls = 0;
    mockConsole(async (url) => {
      if (url.includes('/admin/scholarships')) {
        calls += 1;
        if (fail) {
          return jsonResponse({ message: 'Server Error' }, 500);
        }
        return jsonResponse(paginated([scholarship()]));
      }
      if (url.includes('/admin/sources')) return jsonResponse({ data: [source()] });
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarships-load-error')).toBeTruthy());
    fail = false;
    await fireEvent.press(getByTestId('scholarships-retry'));

    await waitFor(() => expect(getByTestId('scholarship-7')).toBeTruthy());
    expect(calls).toBeGreaterThan(1);
  });

  it('shows an empty state when the catalog is empty', async () => {
    readConsole([]);

    const { getByTestId } = await renderApp(<AdminScholarshipsScreen />);

    await waitFor(() => expect(getByTestId('scholarships-empty')).toBeTruthy());
  });
});

describe('AdminScholarshipEditScreen', () => {
  beforeEach(() => {
    mockGoBack.mockClear();
    mockReplace.mockClear();
    authenticatedAdmin();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('creates a scholarship and then opens it for editing', async () => {
    mockRoute.mockReturnValue({ params: {}, key: 'AdminScholarshipEdit' });
    const fetchMock = mockConsole(async (url, init) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST' && url.endsWith('/admin/scholarships')) {
        return jsonResponse({ data: scholarship({ id: 9, slug: 'new-scheme' }) }, 201);
      }
      if (url.includes('/admin/sources')) return jsonResponse({ data: [source()] });
      if (url.includes('/admin/scholarships')) return jsonResponse(paginated([]));
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getByTestId, getByDisplayValue } = await renderApp(<AdminScholarshipEditScreen />);

    await waitFor(() => expect(getByTestId('scholarship-slug')).toBeTruthy());
    await fireEvent.changeText(getByTestId('scholarship-slug'), 'new-scheme');
    await fireEvent.changeText(getByTestId('scholarship-name'), 'New Scheme');
    await fireEvent.changeText(getByTestId('scholarship-provider'), 'New Provider');
    await fireEvent.changeText(getByTestId('scholarship-country'), 'Newland');
    // The save handler reads the form from the last committed render.
    await waitFor(() => expect(getByDisplayValue('new-scheme')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-save'));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith('AdminScholarshipEdit', { id: 9 }),
    );
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith('/api/v1/admin/scholarships') &&
          (init as RequestInit | undefined)?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('reports validation errors instead of navigating away', async () => {
    mockRoute.mockReturnValue({ params: {}, key: 'AdminScholarshipEdit' });
    mockConsole(async (url, init) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST' && url.endsWith('/admin/scholarships')) {
        return jsonResponse(
          { message: 'The given data was invalid.', errors: { slug: ['The slug is required.'] } },
          422,
        );
      }
      if (url.includes('/admin/sources')) return jsonResponse({ data: [source()] });
      if (url.includes('/admin/scholarships')) return jsonResponse(paginated([]));
      throw new Error(`unexpected fetch: ${url}`);
    });

    const { getByText, getByTestId } = await renderApp(<AdminScholarshipEditScreen />);

    await waitFor(() => expect(getByTestId('scholarship-save')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-save'));

    await waitFor(() => expect(getByText('The slug is required.')).toBeTruthy());
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('saves an edit as a partial update', async () => {
    mockRoute.mockReturnValue({ params: { id: 7 }, key: 'AdminScholarshipEdit' });
    const fetchMock = readConsole([], scholarship());

    const { getByTestId, getByDisplayValue } = await renderApp(<AdminScholarshipEditScreen />);

    // Wait for the row to seed, not just for the empty field to mount.
    await waitFor(() => expect(getByDisplayValue('Test Scheme')).toBeTruthy());
    await fireEvent.changeText(getByTestId('scholarship-name'), 'Renamed Scheme');
    await waitFor(() => expect(getByDisplayValue('Renamed Scheme')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-save'));

    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    const save = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith('/api/v1/admin/scholarships/7') &&
        (init as RequestInit | undefined)?.method === 'PUT',
    );
    expect(save).toBeTruthy();
    expect(JSON.parse(String((save![1] as RequestInit).body)).name).toBe('Renamed Scheme');
  });

  it('verifies a scholarship without leaving the screen', async () => {
    mockRoute.mockReturnValue({ params: { id: 7 }, key: 'AdminScholarshipEdit' });
    const fetchMock = readConsole([], scholarship());

    const { getByTestId } = await renderApp(<AdminScholarshipEditScreen />);

    await waitFor(() => expect(getByTestId('scholarship-verify')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-verify'));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith('/api/v1/admin/scholarships/7/verify') &&
            (init as RequestInit | undefined)?.method === 'POST',
        ),
      ).toBe(true),
    );
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('flags a scholarship as stale through the toggle', async () => {
    mockRoute.mockReturnValue({ params: { id: 7 }, key: 'AdminScholarshipEdit' });
    const fetchMock = readConsole([], scholarship());

    const { getByTestId } = await renderApp(<AdminScholarshipEditScreen />);

    await waitFor(() => expect(getByTestId('scholarship-stale')).toBeTruthy());
    await fireEvent(getByTestId('scholarship-stale'), 'valueChange', true);

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith('/api/v1/admin/scholarships/7/stale') &&
            (init as RequestInit | undefined)?.method === 'PATCH' &&
            JSON.parse(String((init as RequestInit).body)).stale_flag === true,
        ),
      ).toBe(true),
    );
  });

  it('deletes a scholarship only after the inline confirmation', async () => {
    mockRoute.mockReturnValue({ params: { id: 7 }, key: 'AdminScholarshipEdit' });
    const fetchMock = readConsole([], scholarship());

    const { getByTestId } = await renderApp(<AdminScholarshipEditScreen />);

    await waitFor(() => expect(getByTestId('scholarship-delete')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-delete'));

    await waitFor(() => expect(getByTestId('scholarship-delete-confirm')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-delete-confirm'));

    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    expect(
      fetchMock.mock.calls.some(
        ([url, init]) =>
          String(url).endsWith('/api/v1/admin/scholarships/7') &&
          (init as RequestInit | undefined)?.method === 'DELETE',
      ),
    ).toBe(true);
  });

  it('seeds and saves from a deep link, which hands over a string id', async () => {
    mockRoute.mockReturnValue({ params: { id: '7' }, key: 'AdminScholarshipEdit' });
    const fetchMock = readConsole([], scholarship());

    const { getByTestId, getByDisplayValue } = await renderApp(<AdminScholarshipEditScreen />);

    // The form must be seeded, otherwise the guard would hold the data forever.
    await waitFor(() => expect(getByDisplayValue('Test Scheme')).toBeTruthy());

    await fireEvent.changeText(getByTestId('scholarship-name'), 'Deep Linked');
    await waitFor(() => expect(getByDisplayValue('Deep Linked')).toBeTruthy());
    await fireEvent.press(getByTestId('scholarship-save'));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith('/api/v1/admin/scholarships/7') &&
            (init as RequestInit | undefined)?.method === 'PUT',
        ),
      ).toBe(true),
    );
  });
});
