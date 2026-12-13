/**
 * Locale-aware formatting. The API returns UTC ISO-8601 strings and enum
 * slugs; dates and numbers are rendered per the active locale using Intl.
 */

export type AppLocale = 'id' | 'en';

export function localeTag(locale: string): string {
  return locale === 'id' ? 'id-ID' : 'en-US';
}

export function formatDate(
  value: string | Date,
  locale: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(localeTag(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
  }).format(date);
}

export function formatDeadline(value: string | Date, locale: string): string {
  return formatDate(value, locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(localeTag(locale)).format(value);
}

export function formatRelativeDeadline(value: string | Date, locale: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  const diffDays = Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const rtf = new Intl.RelativeTimeFormat(localeTag(locale), { numeric: 'auto' });
  if (diffDays === 0) return rtf.format(0, 'day');
  if (Math.abs(diffDays) <= 30) return rtf.format(diffDays, 'day');
  return rtf.format(Math.round(diffDays / 30), 'month');
}
