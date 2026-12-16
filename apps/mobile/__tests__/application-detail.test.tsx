import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { getDocumentAsync } from 'expo-document-picker';

import type { ApplicationDocument, UserApplication } from '../src/api/types';
import { ApplicationDetailScreen } from '../src/screens/ApplicationDetailScreen';
import { renderApp } from '../src/test-utils/renderApp';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useRoute: () => ({
    key: 'ApplicationDetail-7',
    name: 'ApplicationDetail',
    params: { id: 7 },
  }),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function document(overrides: Partial<ApplicationDocument> = {}): ApplicationDocument {
  return {
    id: 12,
    document_id: 4,
    name: 'Passport copy',
    is_required: true,
    description: 'A clear colour scan.',
    status: 'missing',
    file_path: null,
    note: null,
    updated_at: '2026-12-16T04:00:00Z',
    ...overrides,
  };
}

function application(overrides: Partial<UserApplication> = {}): UserApplication {
  return {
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
    documents: [document()],
    ...overrides,
  };
}

function mockApi(options: { documents?: ApplicationDocument[] } = {}) {
  const documents = options.documents ?? [document()];
  return jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('/documents')) {
      return jsonResponse({ data: documents });
    }
    return jsonResponse({ data: application() });
  });
}

describe('ApplicationDetailScreen', () => {
  afterEach(() => {
    jest.mocked(getDocumentAsync).mockResolvedValue({ canceled: true, assets: null });
    jest.restoreAllMocks();
  });

  it('renders a loading state', async () => {
    jest.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => undefined));

    const { getByTestId } = await renderApp(<ApplicationDetailScreen />);

    expect(getByTestId('application-detail-loading')).toBeTruthy();
  });

  it('renders an error state and retries', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'boom' }, 500))
      .mockResolvedValueOnce(jsonResponse({ message: 'boom' }, 500))
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes('/documents')) {
          return jsonResponse({ data: [document()] });
        }
        return jsonResponse({ data: application() });
      });

    const { getByTestId } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('application-detail-error')).toBeTruthy());
    fireEvent.press(getByTestId('application-detail-retry'));

    await waitFor(() => expect(getByTestId('application-progress')).toBeTruthy());
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });

  it('renders a not-found state for a 404', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ message: 'Not found' }, 404));

    const { getByTestId } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('application-detail-not-found')).toBeTruthy());
  });

  it('renders progress, status flow, notes and the document checklist', async () => {
    mockApi();

    const { getByTestId, getByText } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('application-progress')).toBeTruthy());
    expect(getByText('Stipendium Hungaricum')).toBeTruthy();
    expect(getByText('3/4 dokumen siap')).toBeTruthy();
    expect(getByTestId('application-status-ready')).toBeTruthy();
    expect(getByTestId('application-notes')).toBeTruthy();
    expect(getByTestId('application-document-12')).toBeTruthy();
    expect(getByText('Passport copy')).toBeTruthy();
    expect(getByTestId('document-status-12-ready')).toBeTruthy();
    expect(getByTestId('document-upload-12')).toBeTruthy();
  });

  it('renders the empty documents state', async () => {
    mockApi({ documents: [] });

    const { getByTestId, getByText } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('application-progress')).toBeTruthy());
    expect(getByText('Belum ada dokumen yang wajib diunggah')).toBeTruthy();
  });

  it('shows the server validation error when an upload fails', async () => {
    jest.mocked(getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/passport.pdf',
          name: 'passport.pdf',
          mimeType: 'application/pdf',
          size: 1024,
          lastModified: 0,
        },
      ],
    });
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/upload')) {
        return jsonResponse(
          {
            message: 'The file field must be a file of type: pdf, png, jpg, jpeg.',
            errors: { file: ['The file field must be a file of type: pdf, png, jpg, jpeg.'] },
          },
          422,
        );
      }
      if (url.includes('/documents')) {
        return jsonResponse({ data: [document()] });
      }
      return jsonResponse({ data: application() });
    });

    const { getByTestId } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('document-upload-12')).toBeTruthy());
    fireEvent.press(getByTestId('document-upload-12'));

    await waitFor(() =>
      expect(getByTestId('document-upload-error-12').props.children).toBe(
        'The file field must be a file of type: pdf, png, jpg, jpeg.',
      ),
    );
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/upload'))).toBe(true);
  });

  it('rejects an oversized file before calling the API', async () => {
    jest.mocked(getDocumentAsync).mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/huge.pdf',
          name: 'huge.pdf',
          mimeType: 'application/pdf',
          size: 11 * 1024 * 1024,
          lastModified: 0,
        },
      ],
    });
    const fetchMock = mockApi();

    const { getByTestId } = await renderApp(<ApplicationDetailScreen />);

    await waitFor(() => expect(getByTestId('document-upload-12')).toBeTruthy());
    fireEvent.press(getByTestId('document-upload-12'));

    await waitFor(() => expect(getByTestId('document-upload-error-12')).toBeTruthy());
    expect(getByTestId('document-upload-error-12').props.children).toBe('Berkas maksimal 10 MB.');
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/upload'))).toBe(false);
  });
});
