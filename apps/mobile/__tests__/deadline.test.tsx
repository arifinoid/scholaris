import React from 'react';

import { DeadlineCountdown } from '../src/components';
import { renderApp } from '../src/test-utils/renderApp';

const NOW = new Date('2026-12-16T12:00:00.000Z');

describe('DeadlineCountdown', () => {
  it('renders the remaining days localized', async () => {
    const { getByText } = await renderApp(
      <DeadlineCountdown deadline="2026-12-26T12:00:00.000Z" now={NOW} />,
    );
    expect(getByText('10 hari lagi')).toBeTruthy();
  });

  it('renders a due-today label', async () => {
    const { getByText } = await renderApp(
      <DeadlineCountdown deadline="2026-12-16T23:59:00.000Z" now={NOW} />,
    );
    expect(getByText('Berakhir hari ini')).toBeTruthy();
  });

  it('renders a passed-deadline label', async () => {
    const { getByText } = await renderApp(
      <DeadlineCountdown deadline="2026-12-10T00:00:00.000Z" now={NOW} />,
    );
    expect(getByText('Batas waktu telah berlalu')).toBeTruthy();
  });

  it('renders a placeholder when no deadline is set', async () => {
    const { getByText } = await renderApp(<DeadlineCountdown deadline={null} now={NOW} />);
    expect(getByText('Batas waktu belum ditetapkan')).toBeTruthy();
  });
});
