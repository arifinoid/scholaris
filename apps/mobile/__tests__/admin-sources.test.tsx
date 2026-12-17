import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminSourcesScreen } from '../src/screens/admin/AdminSourcesScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';
import type { AdminSource } from '../src/api/types';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: jest.fn(),
    replace: jest.fn(),
    setOptions: jest.fn(),
  }),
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
