import { Platform } from 'react-native';

import { ApiError, apiRequest, buildQueryString, getApiBaseUrl } from '../src/api/client';
import {
  fetchScholarshipBySlug,
  fetchScholarshipFilters,
  fetchScholarships,
  parseBenefits,
} from '../src/api/scholarships';
import { useAuthStore } from '../src/store/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  const original = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (original === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = original;
    }
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('defaults to the local API base URL', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000/api/v1');
  });

  it('uses a relative base URL on web when EXPO_PUBLIC_API_URL is unset', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(getApiBaseUrl()).toBe('/api/v1');
  });

  it('keeps the explicit base URL on web when EXPO_PUBLIC_API_URL is set', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    process.env.EXPO_PUBLIC_API_URL = 'https://scholaris.example.com/api/v1/';
    expect(getApiBaseUrl()).toBe('https://scholaris.example.com/api/v1');
  });

  it('reads EXPO_PUBLIC_API_URL and strips trailing slashes', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example.com/api/v1/';
    expect(getApiBaseUrl()).toBe('https://api.example.com/api/v1');
  });

  it('drops empty query params and serializes the rest', () => {
    expect(buildQueryString({ country: 'South Korea', level: '', q: undefined, page: 2 })).toBe(
      '?country=South+Korea&page=2',
    );
  });

  it('attaches the stored bearer token', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: [], meta: {} }));

    await apiRequest('/scholarships');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/scholarships');
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer secret-token');
  });

  it('normalizes error payloads into ApiError', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse(
          { message: 'Scholarship not found', errors: { slug: ['No such scholarship'] } },
          404,
        ),
      );

    await expect(apiRequest('/scholarships/nope')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      message: 'Scholarship not found',
      errors: { slug: ['No such scholarship'] },
    });
  });

  it('throws a network ApiError when fetch rejects', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await expect(apiRequest('/scholarships')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('parseBenefits', () => {
  it('parses a JSON array', () => {
    expect(parseBenefits('["Full tuition","Monthly stipend"]')).toEqual([
      'Full tuition',
      'Monthly stipend',
    ]);
  });

  it('parses newline and bullet separated lists', () => {
    expect(parseBenefits('Full tuition\n- Monthly stipend\n• Airfare')).toEqual([
      'Full tuition',
      'Monthly stipend',
      'Airfare',
    ]);
  });

  it('returns an empty list for null or blank values', () => {
    expect(parseBenefits(null)).toEqual([]);
    expect(parseBenefits('   ')).toEqual([]);
  });
});

describe('fetchScholarships', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('requests the filtered, paginated endpoint', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: [], meta: { current_page: 2 } }));

    await fetchScholarships({ country: 'South Korea', q: 'Korea', page: 2, sort: 'deadline' });

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('/api/v1/scholarships?');
    expect(url).toContain('country=South+Korea');
    expect(url).toContain('q=Korea');
    expect(url).toContain('page=2');
    expect(url).toContain('sort=deadline');
  });
});

describe('fetchScholarshipBySlug', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('unwraps the data envelope from the detail endpoint', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { id: 1, slug: 'gks-undergraduate', documents: [], steps: [], timeline: [] },
      }),
    );

    const result = await fetchScholarshipBySlug('gks-undergraduate');
    expect(result.slug).toBe('gks-undergraduate');
    expect(result.documents).toEqual([]);
  });
});

describe('fetchScholarshipFilters', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('unwraps the data envelope from /meta/filters', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { countries: ['South Korea'], levels: ['s1'], providers: ['NIIED'] },
      }),
    );

    await expect(fetchScholarshipFilters()).resolves.toEqual({
      countries: ['South Korea'],
      levels: ['s1'],
      providers: ['NIIED'],
    });
  });
});
