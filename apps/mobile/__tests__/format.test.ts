import { formatDate, formatDeadline, formatNumber, localeTag } from '../src/utils/format';

describe('locale formatting', () => {
  it('maps locales to BCP-47 tags', () => {
    expect(localeTag('id')).toBe('id-ID');
    expect(localeTag('en')).toBe('en-US');
  });

  it('formats dates per locale', () => {
    const value = '2027-04-30T00:00:00.000Z';
    expect(formatDate(value, 'en')).toContain('2027');
    expect(formatDate(value, 'id')).toContain('2027');
    expect(formatDeadline(value, 'en')).toBe('Apr 30, 2027');
  });

  it('formats numbers per locale', () => {
    expect(formatNumber(12345, 'en')).toBe('12,345');
    expect(formatNumber(12345, 'id')).toBe('12.345');
  });
});
