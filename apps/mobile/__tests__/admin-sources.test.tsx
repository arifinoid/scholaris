import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminSourcesScreen } from '../src/screens/admin/AdminSourcesScreen';
import { AdminSourceEditScreen } from '../src/screens/admin/AdminSourceEditScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import type { AdminSource } from '../src/api/types';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockRoute = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
    replace: jest.fn(),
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

function mockSources(items: AdminSource[]) {
  return jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => jsonResponse({ data: items }));
}

describe('AdminSourcesScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockGoBack.mockClear();
    mockRoute.mockReturnValue({ params: {}, key: 'AdminSources' });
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

  it('lists sources with their health and scheduling summary', async () => {
    const fetchMock = mockSources([
      source(),
      source({
        id: 2,
        name: 'Australia Awards',
        country: 'Australia',
        scraper_key: 'australia-awards',
        health_status: 'down',
        is_active: false,
        last_scraped_at: null,
        scrape_interval_minutes: 60,
      }),
    ]);

    const { getByTestId, getByText } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-1')).toBeTruthy());
    expect(getByTestId('source-2')).toBeTruthy();

    expect(getByText('Stipendium Hungaricum')).toBeTruthy();
    expect(getByText('Hungary · stipendium-hungaricum')).toBeTruthy();
    expect(getByText('Sehat')).toBeTruthy();
    expect(getByText('Down')).toBeTruthy();
    expect(getByText('Dijeda')).toBeTruthy();
    expect(getByText('Tiap 1440 menit')).toBeTruthy();
    expect(getByText('Tiap 60 menit')).toBeTruthy();

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/admin/sources');
  });

  it('navigates to the editor when a source is edited', async () => {
    mockSources([source()]);

    const { getByTestId } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-edit-1')).toBeTruthy());
    fireEvent.press(getByTestId('source-edit-1'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminSourceEdit', { id: 1 });
  });

  it('opens the add form', async () => {
    mockSources([]);

    const { getByTestId } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-add')).toBeTruthy());
    fireEvent.press(getByTestId('source-add'));
    expect(mockNavigate).toHaveBeenCalledWith('AdminSourceEdit', {});
  });

  it('deletes a source only after the inline confirmation', async () => {
    const fetchMock = mockSources([source()]);

    const { getByTestId, getByText } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-delete-1')).toBeTruthy());
    fireEvent.press(getByTestId('source-delete-1'));

    // Armed first: nothing has been sent yet.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(getByTestId('source-delete-1-confirm')).toBeTruthy());
    expect(getByText('Hapus permanen')).toBeTruthy();

    fireEvent.press(getByTestId('source-delete-1-confirm'));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            String(url).endsWith('/api/v1/admin/sources/1') &&
            (init as RequestInit | undefined)?.method === 'DELETE',
        ),
      ).toBe(true),
    );
  });

  it('cancels a delete without sending anything', async () => {
    const fetchMock = mockSources([source()]);

    const { getByTestId } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-delete-1')).toBeTruthy());
    fireEvent.press(getByTestId('source-delete-1'));
    await waitFor(() => expect(getByTestId('source-delete-1-cancel')).toBeTruthy());
    fireEvent.press(getByTestId('source-delete-1-cancel'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('runs a source and opens the new run', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/run')) {
        return jsonResponse({
          data: { id: 42, source_id: 1, status: 'pending', fetched_count: 0 },
        });
      }
      return jsonResponse({ data: [source()] });
    });

    const { getByTestId } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('source-run-1')).toBeTruthy());
    fireEvent.press(getByTestId('source-run-1'));

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('AdminScrapeRunDetail', { id: 42 }),
    );
  });

  it('shows an empty state when there are no sources', async () => {
    mockSources([]);

    const { getByTestId } = await renderApp(<AdminSourcesScreen />);

    await waitFor(() => expect(getByTestId('sources-empty')).toBeTruthy());
  });
});

describe('AdminSourceEditScreen', () => {
  beforeEach(() => {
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

  it('seeds and saves an edit from a deep link, which hands over a string id', async () => {
    mockRoute.mockReturnValue({ params: { id: '1' }, key: 'AdminSourceEdit' });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      const init = input as RequestInit;
      const method = init?.method ?? 'GET';
      if (method === 'PUT' && url.includes('/admin/sources/1')) {
        return jsonResponse({ data: source({ scrape_interval_minutes: 60 }) });
      }
      return jsonResponse({ data: [source()] });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(<AdminSourceEditScreen />);

    await waitFor(() => expect(getByDisplayValue('Stipendium Hungaricum')).toBeTruthy());
    fireEvent.changeText(getByTestId('source-interval'), '60');
    // The save handler reads the interval from the last committed render.
    await waitFor(() => expect(getByDisplayValue('60')).toBeTruthy());
    fireEvent.press(getByTestId('source-save'));

    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    const update = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url).endsWith('/api/v1/admin/sources/1') &&
        (init as RequestInit | undefined)?.method === 'PUT',
    );
    expect(update).toBeTruthy();
    expect(JSON.parse(String((update![1] as RequestInit).body)).scrape_interval_minutes).toBe(60);
  });

  it('explains when the deep-linked source does not exist', async () => {
    mockRoute.mockReturnValue({ params: { id: 99 }, key: 'AdminSourceEdit' });
    mockSources([source()]);

    const { getByTestId } = await renderApp(<AdminSourceEditScreen />);

    await waitFor(() => expect(getByTestId('source-edit-not-found')).toBeTruthy());
  });

  it('retries a failed source load', async () => {
    mockRoute.mockReturnValue({ params: { id: 1 }, key: 'AdminSourceEdit' });
    let fail = true;
    let calls = 0;
    jest.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      calls += 1;
      if (fail) {
        return jsonResponse({ message: 'Server Error' }, 500);
      }
      return jsonResponse({ data: [source()] });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(<AdminSourceEditScreen />);

    await waitFor(() => expect(getByTestId('source-edit-error')).toBeTruthy());
    fail = false;
    fireEvent.press(getByTestId('source-edit-retry'));

    await waitFor(() => expect(getByDisplayValue('Stipendium Hungaricum')).toBeTruthy());
    expect(calls).toBeGreaterThan(1);
  });
});
