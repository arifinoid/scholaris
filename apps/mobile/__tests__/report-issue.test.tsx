import React from 'react';
import { fireEvent, waitFor, type RenderResult } from '@testing-library/react-native';

import { ReportIssueModal, type ReportIssueModalProps } from '../src/components/ReportIssueModal';
import { DetailScreen } from '../src/screens/DetailScreen';
import type { CorrectionReport, Scholarship } from '../src/api/types';
import { renderApp } from '../src/test-utils/renderApp';
import { useAuthStore } from '../src/store/authStore';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({
    key: 'Detail-report',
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
  benefits: 'Full tuition',
  url: 'https://example.com/gks',
  source_id: 1,
  stale_flag: false,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

const createdReport: CorrectionReport = {
  id: 12,
  user_id: 3,
  scholarship_id: 1,
  field: 'deadline_at',
  message: 'The deadline should be 31 March 2027.',
  status: 'pending',
  reviewed_by: null,
  created_at: '2026-12-16T08:00:00Z',
  updated_at: '2026-12-16T08:00:00Z',
};

function modalProps(overrides: Partial<ReportIssueModalProps> = {}): ReportIssueModalProps {
  return {
    visible: true,
    scholarshipId: 1,
    isAuthenticated: true,
    onClose: jest.fn(),
    onRequireLogin: jest.fn(),
    ...overrides,
  };
}

/** Fills a valid report so a test can focus on the behaviour under test. */
async function fillValidReport(getByTestId: RenderResult['getByTestId'], field = 'name') {
  await fireEvent.press(getByTestId(`report-field-${field}`));
  await fireEvent.changeText(
    getByTestId('report-message'),
    'The deadline should be 31 March 2027.',
  );
}

describe('ReportIssueModal', () => {
  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('opens from the detail screen with localized field labels', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ data: { ...scholarship, documents: [], steps: [], timeline: [] } }),
      );

    const { findByTestId, getByTestId, getByText } = await renderApp(<DetailScreen />);
    await fireEvent.press(await findByTestId('detail-report'));

    expect(await findByTestId('report-modal')).toBeTruthy();
    expect(getByTestId('report-field-deadline_at')).toBeTruthy();
    expect(getByText('Laporkan masalah')).toBeTruthy();
  });

  it('blocks an empty submit with localized validation errors', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { getByTestId, findByText } = await renderApp(<ReportIssueModal {...modalProps()} />);

    await fireEvent.press(getByTestId('report-submit'));

    expect(await findByText('Pilih bidang yang akan dilaporkan.')).toBeTruthy();
    expect(await findByText('Jelaskan masalahnya.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a message shorter than 10 characters', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');

    const { getByTestId, findByText } = await renderApp(<ReportIssueModal {...modalProps()} />);

    await fireEvent.press(getByTestId('report-field-name'));
    await fireEvent.changeText(getByTestId('report-message'), 'too short');
    await fireEvent.press(getByTestId('report-submit'));

    expect(await findByText('Pesan minimal 10 karakter.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('submits the selected enum field and confirms success', async () => {
    useAuthStore.setState({
      user: { id: 3, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ data: createdReport }, 201));

    const { getByTestId, findByTestId } = await renderApp(<ReportIssueModal {...modalProps()} />);

    await fillValidReport(getByTestId, 'deadline_at');
    await fireEvent.press(getByTestId('report-submit'));

    expect(await findByTestId('report-success')).toBeTruthy();

    const post = fetchMock.mock.calls.find(
      ([input, init]) =>
        String(input).includes('/scholarships/1/report') && init?.method === 'POST',
    );
    expect(post).toBeTruthy();
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      field: 'deadline_at',
      message: 'The deadline should be 31 March 2027.',
    });
  });

  it('shows a duplicate message on 409', async () => {
    useAuthStore.setState({
      user: { id: 3, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse({ message: 'You already have a pending report for this field.' }, 409),
      );

    const { getByTestId, findByText } = await renderApp(<ReportIssueModal {...modalProps()} />);

    await fillValidReport(getByTestId, 'provider');
    await fireEvent.press(getByTestId('report-submit'));

    expect(
      await findByText('Anda sudah memiliki laporan yang masih diproses untuk bidang ini.'),
    ).toBeTruthy();
  });

  it('shows the server field errors on 422', async () => {
    useAuthStore.setState({
      user: { id: 3, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'secret-token',
      isAuthenticated: true,
    });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        jsonResponse(
          { message: 'Validation failed', errors: { message: ['The message is too short.'] } },
          422,
        ),
      );

    const { getByTestId, findByText } = await renderApp(<ReportIssueModal {...modalProps()} />);

    await fillValidReport(getByTestId, 'name');
    await fireEvent.press(getByTestId('report-submit'));

    expect(await findByText('The message is too short.')).toBeTruthy();
  });

  it('routes guests to login without calling the API', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    const onRequireLogin = jest.fn();
    const onClose = jest.fn();

    const { getByTestId, findByTestId } = await renderApp(
      <ReportIssueModal {...modalProps({ isAuthenticated: false, onRequireLogin, onClose })} />,
    );

    expect(await findByTestId('report-guest-hint')).toBeTruthy();
    await fillValidReport(getByTestId, 'name');
    await fireEvent.press(getByTestId('report-submit'));

    expect(onRequireLogin).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the user to login when the API answers 401', async () => {
    useAuthStore.setState({
      user: { id: 3, name: 'Test', email: 't@e.com', role: 'user' },
      token: 'stale-token',
      isAuthenticated: true,
    });
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ message: 'Unauthenticated.' }, 401));
    const onRequireLogin = jest.fn();
    const onClose = jest.fn();

    const { getByTestId } = await renderApp(
      <ReportIssueModal {...modalProps({ onRequireLogin, onClose })} />,
    );

    await fillValidReport(getByTestId, 'name');
    await fireEvent.press(getByTestId('report-submit'));

    await waitFor(() => expect(onRequireLogin).toHaveBeenCalledTimes(1));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
