import { ApiError } from '../src/api/client';
import {
  createDocument,
  createScholarship,
  createSource,
  createStep,
  createTimelineEvent,
  deleteDocument,
  deleteScholarship,
  deleteSource,
  deleteStep,
  deleteTimelineEvent,
  fetchAdminScholarship,
  fetchAdminScholarships,
  fetchDocuments,
  fetchReport,
  fetchReports,
  fetchScrapeRun,
  fetchScrapeRuns,
  fetchSources,
  fetchSteps,
  fetchTimelineEvents,
  reviewReport,
  runSource,
  setScholarshipStale,
  updateDocument,
  updateScholarship,
  updateSource,
  updateStep,
  updateTimelineEvent,
  verifyScholarship,
} from '../src/api/admin';
import { useAuthStore } from '../src/store/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const scholarship = {
  id: 7,
  slug: 'test-scheme',
  name: 'Test Scheme',
  provider: 'Test Provider',
  country: 'Testland',
  level: 's2',
  funding: 'partial',
  status: 'draft',
  deadline_at: null,
  announced_at: null,
  duration: null,
  language: null,
  eligibility_summary: null,
  benefits: null,
  url: null,
  source_id: 3,
  stale_flag: false,
  created_at: '2026-12-17T00:00:00Z',
  updated_at: '2026-12-17T00:00:00Z',
};

const scrapeRun = {
  id: 41,
  source_id: 3,
  status: 'success',
  started_at: '2026-12-17T00:00:00Z',
  finished_at: '2026-12-17T00:00:05Z',
  duration_ms: 5000,
  fetched_count: 12,
  created_count: 2,
  updated_count: 3,
  skipped_count: 7,
  error: null,
  meta: { stale_count: 1 },
  created_at: '2026-12-17T00:00:00Z',
  updated_at: '2026-12-17T00:00:05Z',
  source: {
    id: 3,
    name: 'Test Source',
    url: 'https://example.com',
    country: 'Testland',
    health_status: 'healthy',
  },
};

describe('admin api client', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: 'admin-token', isAuthenticated: true });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('lists scholarships with filters and unwraps the envelope', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: [scholarship],
        meta: {
          current_page: 1,
          from: 1,
          to: 1,
          per_page: 15,
          last_page: 1,
          total: 1,
        },
      }),
    );

    const page = await fetchAdminScholarships({ status: 'draft', q: 'test', per_page: 5 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships?status=draft&q=test&per_page=5',
    );
    expect(init?.method).toBe('GET');
    expect(page.data[0].slug).toBe('test-scheme');
  });

  it('fetches one scholarship and unwraps the data envelope', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: scholarship }));

    const result = await fetchAdminScholarship(7);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7',
    );
    expect(result.id).toBe(7);
  });

  it('creates a scholarship with every required column', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: scholarship }, 201));

    await createScholarship({
      slug: 'test-scheme',
      name: 'Test Scheme',
      provider: 'Test Provider',
      country: 'Testland',
      level: 's2',
      funding: 'partial',
      status: 'draft',
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/admin/scholarships');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toMatchObject({ slug: 'test-scheme', level: 's2' });
  });

  it('partially updates a scholarship', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: scholarship }));

    await updateScholarship(7, { name: 'Renamed' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/admin/scholarships/7');
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Renamed' });
  });

  it('deletes a scholarship', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));

    await deleteScholarship(7);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/admin/scholarships/7');
    expect(init?.method).toBe('DELETE');
  });

  it('verifies and flags a scholarship as stale', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({ data: scholarship }));

    await verifyScholarship(7);
    await setScholarshipStale(7, true);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/verify',
    );
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/stale',
    );
    expect(fetchMock.mock.calls[1][1]?.method).toBe('PATCH');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({ stale_flag: true });
  });

  it('manages nested documents, steps and timeline events', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({ data: { id: 9, scholarship_id: 7 } }));

    await createDocument(7, { name: 'Passport', is_required: true, sort_order: 1 });
    await updateDocument(9, { name: 'Passport', is_required: false, sort_order: 1 });
    await deleteDocument(9);
    await fetchDocuments(7);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/documents',
    );
    expect(fetchMock.mock.calls[0][1]?.method).toBe('POST');
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/documents/9',
    );
    expect(fetchMock.mock.calls[1][1]?.method).toBe('PUT');
    expect(String(fetchMock.mock.calls[2][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/documents/9',
    );
    expect(fetchMock.mock.calls[2][1]?.method).toBe('DELETE');
    expect(String(fetchMock.mock.calls[3][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/documents',
    );

    await createStep(7, { order: 1, title: 'Prepare documents', offset_days: 30 });
    await updateStep(9, { order: 1, title: 'Prepare documents', offset_days: 30 });
    await deleteStep(9);
    await fetchSteps(7);

    expect(String(fetchMock.mock.calls[4][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/steps',
    );
    expect(String(fetchMock.mock.calls[5][0])).toBe('http://127.0.0.1:8000/api/v1/admin/steps/9');
    expect(fetchMock.mock.calls[5][1]?.method).toBe('PUT');
    expect(String(fetchMock.mock.calls[6][0])).toBe('http://127.0.0.1:8000/api/v1/admin/steps/9');
    expect(fetchMock.mock.calls[6][1]?.method).toBe('DELETE');

    await createTimelineEvent(7, { label: 'Opening', event_date: null });
    await updateTimelineEvent(9, { label: 'Opening', event_date: null });
    await deleteTimelineEvent(9);
    await fetchTimelineEvents(7);

    expect(String(fetchMock.mock.calls[8][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scholarships/7/timeline',
    );
    expect(String(fetchMock.mock.calls[9][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/timeline/9',
    );
    expect(fetchMock.mock.calls[9][1]?.method).toBe('PUT');
    expect(String(fetchMock.mock.calls[10][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/timeline/9',
    );
    expect(fetchMock.mock.calls[10][1]?.method).toBe('DELETE');
  });

  it('lists, creates, updates and deletes sources', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({ data: { id: 3 } }));

    await fetchSources();
    await createSource({
      name: 'Test Source',
      url: 'https://example.com',
      country: 'Testland',
      scraper_key: 'test-source',
      health_status: 'unknown',
      is_active: true,
    });
    await updateSource(3, {
      name: 'Test Source',
      url: 'https://example.com',
      country: 'Testland',
      scraper_key: 'test-source',
      health_status: 'healthy',
      is_active: false,
    });
    await deleteSource(3);

    expect(String(fetchMock.mock.calls[0][0])).toBe('http://127.0.0.1:8000/api/v1/admin/sources');
    expect(String(fetchMock.mock.calls[1][0])).toBe('http://127.0.0.1:8000/api/v1/admin/sources');
    expect(fetchMock.mock.calls[1][1]?.method).toBe('POST');
    expect(String(fetchMock.mock.calls[2][0])).toBe('http://127.0.0.1:8000/api/v1/admin/sources/3');
    expect(fetchMock.mock.calls[2][1]?.method).toBe('PUT');
    expect(String(fetchMock.mock.calls[3][0])).toBe('http://127.0.0.1:8000/api/v1/admin/sources/3');
    expect(fetchMock.mock.calls[3][1]?.method).toBe('DELETE');
  });

  it('queues a scrape and returns the pending run', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: scrapeRun }, 202));

    const result = await runSource(3);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/admin/sources/3/run');
    expect(init?.method).toBe('POST');
    expect(result.id).toBe(41);
  });

  it('lists scrape runs filtered by source and status', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: [scrapeRun],
        meta: {
          current_page: 1,
          from: 1,
          to: 1,
          per_page: 20,
          last_page: 1,
          total: 1,
        },
      }),
    );

    const page = await fetchScrapeRuns({ source_id: 3, status: 'success' });

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scrape-runs?source_id=3&status=success',
    );
    expect(page.data[0].source?.name).toBe('Test Source');
  });

  it('fetches one scrape run with its source summary', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: scrapeRun }));

    const result = await fetchScrapeRun(41);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/scrape-runs/41',
    );
    expect(result.meta.stale_count).toBe(1);
  });

  it('fetches one report with its reporter and scholarship', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { id: 12, field: 'deadline_at', message: 'Out of date.', user: { id: 1 } },
      }),
    );

    const result = await fetchReport(12);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/reports/12',
    );
    expect(result.field).toBe('deadline_at');
    expect(result.user?.id).toBe(1);
  });

  it('lists reports filtered by status', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: [],
        meta: {
          current_page: 1,
          from: 0,
          to: 0,
          per_page: 20,
          last_page: 0,
          total: 0,
        },
      }),
    );

    await fetchReports({ status: 'pending' });

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'http://127.0.0.1:8000/api/v1/admin/reports?status=pending',
    );
  });

  it('approves a report', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { id: 12, status: 'approved' } }));

    await reviewReport(12, { status: 'approved' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/admin/reports/12');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ status: 'approved' });
  });

  it('normalizes a 403 into an ApiError so the gate can branch on it', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ message: 'Forbidden' }, 403));

    await expect(fetchSources()).rejects.toMatchObject({ name: ApiError.name, status: 403 });
  });

  it('normalizes 422 validation errors so forms can show field messages', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse(
          { message: 'Validation failed', errors: { slug: ['The slug has already been taken.'] } },
          422,
        ),
      );

    await expect(
      createScholarship({
        slug: 'taken',
        name: 'Test',
        provider: 'Test',
        country: 'Testland',
        level: 's1',
        funding: 'fully',
        status: 'draft',
      }),
    ).rejects.toMatchObject({
      name: ApiError.name,
      status: 422,
      errors: { slug: ['The slug has already been taken.'] },
    });
  });
});
