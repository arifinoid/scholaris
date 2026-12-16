import { ApiError, apiRequest } from '../src/api/client';
import {
  applicationKeys,
  createApplication,
  deleteApplication,
  fetchApplication,
  fetchApplicationDocuments,
  fetchApplications,
  removeDocumentUpload,
  updateApplication,
  updateDocument,
  uploadDocument,
} from '../src/api/applications';
import { fetchMe, updateLocale } from '../src/api/auth';
import { useAuthStore } from '../src/store/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const application = {
  id: 7,
  status: 'documents',
  current_step: 2,
  notes: 'waiting on diploma',
  applied_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-16T04:00:00Z',
  scholarship: {
    id: 3,
    slug: 'stipendium-hungaricum',
    name: 'Stipendium Hungaricum',
    provider: 'Hungarian Government',
    country: 'Hungary',
    level: 's1',
    funding: 'fully',
    status: 'open',
    deadline_at: '2026-01-15T00:00:00Z',
    url: 'https://example.com',
    source: null,
  },
  progress: { total: 4, ready: 2, uploaded: 1, missing: 1, draft: 0 },
  documents: [
    {
      id: 12,
      document_id: 4,
      name: 'Passport copy',
      is_required: true,
      description: null,
      status: 'missing',
      file_path: null,
      note: null,
      updated_at: '2026-12-16T04:00:00Z',
    },
  ],
};

describe('applications API', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('exposes the query key factory from the contract', () => {
    expect(applicationKeys.all).toEqual(['applications']);
    expect(applicationKeys.list({ page: 1 })).toEqual(['applications', 'list', { page: 1 }]);
    expect(applicationKeys.detail(7)).toEqual(['applications', 'detail', 7]);
    expect(applicationKeys.documents(7)).toEqual(['applications', 'documents', 7]);
  });

  it('fetches the paginated /me/applications list', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: [application],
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

    const result = await fetchApplications({ page: 1, per_page: 15 });

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/me/applications');
    expect(String(fetchMock.mock.calls[0][0])).toContain('page=1');
    expect(result.data[0].id).toBe(7);
    expect(result.meta.total).toBe(1);
  });

  it('unwraps the detail envelope', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ data: application }));
    const result = await fetchApplication(7);
    expect(result.id).toBe(7);
    expect(result.documents?.[0].name).toBe('Passport copy');
  });

  it('creates an application with scholarship_id', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: application }, 201));

    await createApplication({ scholarship_id: 3 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me/applications');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ scholarship_id: 3 });
  });

  it('patches only the sent application fields', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { ...application, status: 'ready' } }));

    await updateApplication(7, { status: 'ready' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me/applications/7');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ status: 'ready' });
  });

  it('deletes an application and tolerates a 204 empty body', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse(undefined, 204));

    await expect(deleteApplication(7)).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me/applications/7');
    expect(init?.method).toBe('DELETE');
  });

  it('fetches the documents sub-collection', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: application.documents }));

    const result = await fetchApplicationDocuments(7);

    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/me/applications/7/documents');
    expect(result).toHaveLength(1);
  });

  it('updates a document status', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: { ...application.documents![0], status: 'ready' } }));

    await updateDocument(12, { status: 'ready' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me/documents/12');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ status: 'ready' });
  });

  it('uploads a multipart file without setting Content-Type', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: application.documents![0] }));

    await uploadDocument(12, {
      uri: 'file:///tmp/passport.pdf',
      name: 'passport.pdf',
      type: 'application/pdf',
    });

    const [, init] = fetchMock.mock.calls[0];
    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(init?.method).toBe('POST');
    expect(headers['Content-Type']).toBeUndefined();
    expect(init?.body).toBeInstanceOf(FormData);
  });

  it('removes a stored upload', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { ...application.documents![0], file_path: null, status: 'missing' },
      }),
    );

    await removeDocumentUpload(12);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me/documents/12/upload');
    expect(init?.method).toBe('DELETE');
  });

  it('maps 422 validation payloads to ApiError with field errors', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(
        {
          message: 'The file field must not be greater than 10240 kilobytes.',
          errors: { file: ['The file field must not be greater than 10240 kilobytes.'] },
        },
        422,
      ),
    );

    await expect(
      uploadDocument(12, { uri: 'file:///tmp/big.pdf', name: 'big.pdf', type: 'application/pdf' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      errors: { file: ['The file field must not be greater than 10240 kilobytes.'] },
    });
  });

  it('maps 409 duplicates to ApiError', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ message: 'You are already tracking this scholarship.' }, 409),
      );

    await expect(createApplication({ scholarship_id: 3 })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('auth profile API', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: 'secret-token', isAuthenticated: true });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('fetches /me and unwraps the envelope', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { id: 1, name: 'Test', email: 't@e.com', role: 'user', locale: 'id' },
      }),
    );

    const me = await fetchMe();
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/me');
    expect(me.locale).toBe('id');
  });

  it('patches the locale through /me', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({
        data: { id: 1, name: 'Test', email: 't@e.com', role: 'user', locale: 'en' },
      }),
    );

    await updateLocale('en');

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/v1/me');
    expect(init?.method).toBe('PATCH');
    expect(JSON.parse(String(init?.body))).toEqual({ locale: 'en' });
  });

  it('sends the stored bearer token', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ data: [] }));
    await apiRequest('/me/applications');
    const headers = (fetchMock.mock.calls[0][1]?.headers ?? {}) as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer secret-token');
  });
});
