import React from 'react';
import { Share } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import type { Scholarship } from '../src/api/types';
import { DetailScreen } from '../src/screens/DetailScreen';
import { renderApp } from '../src/test-utils/renderApp';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({
    key: 'Detail-share',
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

describe('DetailScreen share action', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shares the scholarship name and its URL', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () =>
        jsonResponse({ data: { ...scholarship, documents: [], steps: [], timeline: [] } }),
      );
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });

    const { findByTestId } = await renderApp(<DetailScreen />);
    fireEvent.press(await findByTestId('detail-share'));

    expect(shareSpy).toHaveBeenCalledWith({
      title: scholarship.name,
      message: `${scholarship.name}\nhttps://example.com/gks`,
    });
  });
});
