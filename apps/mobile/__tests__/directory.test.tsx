import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Scholarship } from '../src/api/types';
import { DirectoryScreen } from '../src/screens/DirectoryScreen';
import { renderApp } from '../src/test-utils/renderApp';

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

const scholarship: Scholarship = {
  id: 1,
  slug: 'gks-undergraduate',
  name: 'Global Korea Scholarship - Undergraduate (GKS-U)',
  provider: 'NIIED / Korean Government',
  country: 'South Korea',
  level: 's1',
  funding: 'fully',
  status: 'open',
  deadline_at: '2027-04-30T23:59:59.000Z',
  announced_at: null,
  duration: '4 years',
  language: 'Korean / English',
  eligibility_summary: 'Graduates by 2027, under 25.',
  benefits: 'Full tuition\nMonthly allowance',
  url: 'https://example.com/gks',
  source_id: 1,
  stale_flag: false,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

function mockApi() {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/meta/filters')) {
      return jsonResponse({
        data: {
          countries: ['South Korea', 'Hungary'],
          levels: ['s1', 's2'],
          providers: ['NIIED / Korean Government'],
        },
      });
    }
    return jsonResponse({
      data: [scholarship],
      meta: {
        current_page: 1,
        from: 1,
        to: 1,
        per_page: 15,
        last_page: 1,
        total: 1,
      },
    });
  });
}

describe('DirectoryScreen', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('loads scholarships from the API and renders a card', async () => {
    const fetchMock = mockApi();
    const { getByText, getByTestId } = await renderApp(<DirectoryScreen />);

    await waitFor(() => expect(getByTestId(`scholarship-${scholarship.slug}`)).toBeTruthy());
    expect(getByText(scholarship.name)).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/scholarships');
  });

  it('sends country filters to the API', async () => {
    const fetchMock = mockApi();
    const { getByTestId } = await renderApp(<DirectoryScreen />);

    await waitFor(() => expect(getByTestId(`scholarship-${scholarship.slug}`)).toBeTruthy());

    fireEvent.press(getByTestId('filter-country-South Korea'));

    await waitFor(() => {
      const called = fetchMock.mock.calls.some((call) =>
        String(call[0]).includes('country=South+Korea'),
      );
      expect(called).toBe(true);
    });
  });

  it('keeps the filter rows at their intrinsic height on web', async () => {
    mockApi();
    const { getByTestId } = await renderApp(<DirectoryScreen />);

    // react-native-web's ScrollView defaults to `flexShrink: 1`. The directory
    // column is over-constrained by the list, so a shrinkable row collapses to a
    // fraction of its height and the chip labels are clipped out of sight.
    for (const testID of ['filter-country-row', 'filter-level-row', 'filter-status-row']) {
      expect(StyleSheet.flatten(getByTestId(testID).props.style)).toMatchObject({
        flexGrow: 0,
        flexShrink: 0,
      });
    }
  });

  it('debounces search input and sends the query', async () => {
    const fetchMock = mockApi();
    const { getByTestId } = await renderApp(<DirectoryScreen />);

    await waitFor(() => expect(getByTestId('directory-search')).toBeTruthy());

    fireEvent.changeText(getByTestId('directory-search'), 'Korea');

    await waitFor(
      () => {
        const called = fetchMock.mock.calls.some((call) => String(call[0]).includes('q=Korea'));
        expect(called).toBe(true);
      },
      { timeout: 1500 },
    );
  });

  it('navigates to the detail screen when a card is pressed', async () => {
    mockApi();
    const { getByTestId } = await renderApp(<DirectoryScreen />);

    const card = await waitFor(() => getByTestId(`scholarship-${scholarship.slug}`));
    fireEvent.press(card);

    expect(mockNavigate).toHaveBeenCalledWith('Detail', { slug: scholarship.slug });
  });
});
