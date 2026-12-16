import { ApiError } from '../src/api/client';
import { REPORT_FIELDS, reportScholarship } from '../src/api/reports';
import { useAuthStore } from '../src/store/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const report = {
  id: 12,
  user_id: 3,
  scholarship_id: 5,
  field: 'deadline_at',
  message: 'The deadline shown is one year out of date.',
  status: 'pending',
  reviewed_by: null,
  created_at: '2026-12-16T08:00:00Z',
  updated_at: '2026-12-16T08:00:00Z',
};

describe('reportScholarship', () => {
  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('exposes every reportable field', () => {
    expect(REPORT_FIELDS).toEqual([
      'name',
      'provider',
      'country',
      'level',
      'funding',
      'status',
      'deadline_at',
      'announced_at',
      'duration',
      'language',
      'eligibility_summary',
      'benefits',
      'url',
      'other',
    ]);
  });

  it('posts the enum field and message, unwrapping the data envelope', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: report }, 201));

    const result = await reportScholarship(5, 'deadline_at', report.message);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://127.0.0.1:8000/api/v1/scholarships/5/report');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      field: 'deadline_at',
      message: report.message,
    });
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
    expect(result.id).toBe(12);
    expect(result.status).toBe('pending');
  });

  it('normalizes a 409 duplicate into an ApiError', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ message: 'You already have a pending report for this field.' }, 409),
      );

    await expect(
      reportScholarship(5, 'provider', 'The provider name is wrong.'),
    ).rejects.toMatchObject({ name: ApiError.name, status: 409 });
  });

  it('normalizes 422 validation errors so the UI can show field messages', async () => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse(
          { message: 'Validation failed', errors: { message: ['The message is too short.'] } },
          422,
        ),
      );

    await expect(reportScholarship(5, 'name', 'short')).rejects.toMatchObject({
      name: ApiError.name,
      status: 422,
      errors: { message: ['The message is too short.'] },
    });
  });

  it('normalizes a 401 from an expired token into an ApiError', async () => {
    useAuthStore.setState({ user: null, token: 'stale-token', isAuthenticated: true });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ message: 'Unauthenticated.' }, 401));

    await expect(reportScholarship(5, 'name', 'A long enough message.')).rejects.toMatchObject({
      name: ApiError.name,
      status: 401,
    });
  });
});
