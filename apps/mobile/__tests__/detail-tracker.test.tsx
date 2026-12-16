import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import type { Scholarship, UserApplication } from '../src/api/types';
import { DetailScreen } from '../src/screens/DetailScreen';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({
    key: 'Detail-gks',
    name: 'Detail',
    params: { slug: 'gks-undergraduate' },
  }),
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

const application: UserApplication = {
  id: 7,
  status: 'researching',
  current_step: null,
  notes: null,
  applied_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-16T04:00:00Z',
  scholarship: {
    id: 1,
    slug: 'gks-undergraduate',
    name: scholarship.name,
    provider: scholarship.provider,
    country: scholarship.country,
    level: 's1',
    funding: 'fully',
    status: 'open',
    deadline_at: scholarship.deadline_at,
    url: scholarship.url,
    source: null,
  },
  progress: { total: 0, ready: 0, uploaded: 0, missing: 0, draft: 0 },
};

function mockDetail() {
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/me/applications')) {
      return jsonResponse({ data: application }, 201);
    }
    return jsonResponse({
      data: { ...scholarship, documents: [], steps: [], timeline: [] },
    });
  });
}

describe('DetailScreen save to tracker', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('routes guests to Login without calling the API', async () => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    const fetchMock = mockDetail();

    const { getByTestId, findByTestId } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-save-tracker'));

    expect(mockNavigate).toHaveBeenCalledWith('Login');
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/me/applications'))).toBe(
      false,
    );
    expect(getByTestId('detail-tracker')).toBeTruthy();
  });

  it('creates the application and confirms success', async () => {
    useAuthStore.setState({
      user: { id: 1, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    const fetchMock = mockDetail();

    const { findByTestId, getByText } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-save-tracker'));

    await waitFor(() => expect(getByText('Tersimpan ke pelacak.')).toBeTruthy());
    const post = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input).includes('/me/applications') &&
        (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(post).toBeTruthy();
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ scholarship_id: 1 });
  });

  it('handles a 409 duplicate gracefully', async () => {
    useAuthStore.setState({
      user: { id: 1, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/me/applications')) {
        return jsonResponse({ message: 'You are already tracking this scholarship.' }, 409);
      }
      return jsonResponse({
        data: { ...scholarship, documents: [], steps: [], timeline: [] },
      });
    });

    const { findByTestId, getByText } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-save-tracker'));

    await waitFor(() => expect(getByText('Anda sudah melacak beasiswa ini.')).toBeTruthy());
  });
});
