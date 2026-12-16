import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { Chip, Input, ReportIssueModal, type ReportIssueModalProps } from '../src/components';
import { ApplicationDetailScreen } from '../src/screens/ApplicationDetailScreen';
import { DetailScreen } from '../src/screens/DetailScreen';
import { NotificationCenterScreen } from '../src/screens/NotificationCenterScreen';
import type { AppNotification, Scholarship, UserApplication } from '../src/api/types';
import { colors } from '../src/theme/tokens';
import { renderApp } from '../src/test-utils/renderApp';
import { renderWithProviders } from '../src/test-utils/render';
import { useAuthStore } from '../src/store/authStore';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  // Screens read either `slug` or `id`; serve both from one route.
  useRoute: () => ({
    key: 'accessibility',
    name: 'Detail',
    params: { slug: 'gks-undergraduate', id: 7 },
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

const application: UserApplication = {
  id: 7,
  status: 'documents',
  current_step: 2,
  notes: 'waiting on diploma',
  applied_at: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-16T04:00:00.000Z',
  scholarship: {
    id: 3,
    slug: 'stipendium-hungaricum',
    name: 'Stipendium Hungaricum',
    provider: 'Hungarian Government',
    country: 'Hungary',
    level: 's1',
    funding: 'fully',
    status: 'open',
    deadline_at: '2026-01-15T00:00:00.000Z',
    url: 'https://example.com',
    source: null,
  },
  progress: { total: 4, ready: 2, uploaded: 1, missing: 1, draft: 0 },
  documents: [],
};

function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 4,
    kind: 'deadline',
    title: 'Deadline in 7 days',
    body: 'Stipendium Hungaricum closes on 15 Jan 2026.',
    read_at: null,
    created_at: '2026-12-16T06:00:00Z',
    ...overrides,
  };
}

function notificationList(items: AppNotification[], unreadCount = 0): Response {
  return jsonResponse({
    data: items,
    meta: {
      current_page: 1,
      from: items.length ? 1 : null,
      to: items.length ? items.length : null,
      per_page: 20,
      last_page: 1,
      total: items.length,
      unread_count: unreadCount,
    },
  });
}

function signIn() {
  useAuthStore.setState({
    user: { id: 1, name: 'Test', email: 't@e.com', role: 'user' },
    token: 'secret-token',
    isAuthenticated: true,
  });
}

describe('Input accessible name', () => {
  it('announces the visible label instead of the generic "Input Field"', async () => {
    await renderWithProviders(
      <Input label="Email" value="" onChangeText={jest.fn()} testID="email" />,
    );

    const field = screen.getByLabelText('Email');
    expect(field.props.testID).toBe('email');
    expect(field.props.accessibilityLabel).toBe('Email');
  });

  it('falls back to accessibilityLabel when no visible label is rendered', async () => {
    await renderWithProviders(
      <Input
        accessibilityLabel="Search"
        placeholder="Search…"
        value=""
        onChangeText={jest.fn()}
        testID="search"
      />,
    );

    expect(screen.getByLabelText('Search').props.testID).toBe('search');
  });

  it('links the visible label to the field with a shared id and htmlFor', async () => {
    await renderWithProviders(
      <Input label="Email" value="" onChangeText={jest.fn()} testID="email" />,
    );

    const fieldId = screen.getByLabelText('Email').props.id as string;
    expect(fieldId).toBeTruthy();

    // Walk up from the label text to the host label element and compare ids.
    let node: ReturnType<typeof screen.getByText> | null = screen.getByText('Email');
    while (node && node.props.htmlFor === undefined) {
      node = node.parent;
    }
    expect(node?.props.htmlFor).toBe(fieldId);
  });
});

describe('Chip pressed state', () => {
  it('exposes an active chip as pressed to assistive tech', async () => {
    await renderWithProviders(<Chip label="All" active testID="chip-active" />);

    expect(screen.getByRole('button', { selected: true })).toBeTruthy();
    expect(screen.getByTestId('chip-active').props['aria-pressed']).toBe(true);
    expect(screen.getByTestId('chip-active').props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('exposes an inactive chip as not pressed', async () => {
    await renderWithProviders(<Chip label="All" testID="chip-inactive" />);

    expect(screen.getByTestId('chip-inactive').props['aria-pressed']).toBe(false);
    expect(screen.getByTestId('chip-inactive').props.accessibilityState).toMatchObject({
      selected: false,
    });
  });
});

describe('Notice live region and error tone', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('announces a tracker failure in the error tone', async () => {
    signIn();
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/me/applications')) {
        return jsonResponse({ message: 'Server error' }, 500);
      }
      return jsonResponse({
        data: { ...scholarship, documents: [], steps: [], timeline: [] },
      });
    });

    const { findByTestId, getByTestId } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-save-tracker'));

    const notice = await waitFor(() => getByTestId('detail-tracker-notice'));
    expect(notice.props.accessibilityLiveRegion).toBe('polite');
    expect(StyleSheet.flatten(notice.props.style).color).toBe(colors.error600);
  });

  it('announces a tracker success in the success tone', async () => {
    signIn();
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/me/applications')) {
        return jsonResponse({ data: application }, 201);
      }
      return jsonResponse({
        data: { ...scholarship, documents: [], steps: [], timeline: [] },
      });
    });

    const { findByTestId, getByTestId } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-save-tracker'));

    const notice = await waitFor(() => getByTestId('detail-tracker-notice'));
    expect(StyleSheet.flatten(notice.props.style).color).toBe(colors.success700);
  });

  it('announces an application status failure in the error tone', async () => {
    signIn();
    jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/documents')) {
        return jsonResponse({ data: [] });
      }
      if (init?.method === 'PATCH') {
        return jsonResponse({ message: 'Server error' }, 500);
      }
      return jsonResponse({ data: application });
    });

    const { findByTestId, getByTestId } = await renderApp(<ApplicationDetailScreen />);
    fireEvent.press(await findByTestId('application-status-ready'));

    const notice = await waitFor(() => getByTestId('application-notice'));
    expect(notice.props.accessibilityLiveRegion).toBe('polite');
    expect(StyleSheet.flatten(notice.props.style).color).toBe(colors.error600);
  });
});

describe('Notification unread label', () => {
  beforeEach(() => {
    signIn();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
    jest.restoreAllMocks();
  });

  it('names the unread state on the card itself', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(notificationList([notification()], 1));

    const { findByTestId, getByLabelText } = await renderApp(<NotificationCenterScreen />);
    const card = await findByTestId('notification-4');

    expect(card.props.accessibilityLabel).toBe('Deadline in 7 days, Belum dibaca');
    expect(getByLabelText('Deadline in 7 days, Belum dibaca')).toBeTruthy();
  });

  it('does not mark a read notification as unread', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        notificationList([notification({ id: 5, read_at: '2026-12-16T07:00:00Z' })], 0),
      );

    const { findByTestId } = await renderApp(<NotificationCenterScreen />);
    const card = await findByTestId('notification-5');

    expect(card.props.accessibilityLabel).toBe('Deadline in 7 days');
  });
});

describe('Report dialog name', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('names the dialog after its title', async () => {
    const props: ReportIssueModalProps = {
      visible: true,
      scholarshipId: 1,
      isAuthenticated: true,
      onClose: jest.fn(),
      onRequireLogin: jest.fn(),
    };

    const { getByLabelText } = await renderApp(<ReportIssueModal {...props} />);

    expect(getByLabelText('Laporkan masalah')).toBeTruthy();
  });
});
