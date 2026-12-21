import { renderHook } from '@testing-library/react';
import { type ReactNode } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { type Formatters, useFormat } from './useFormat';

// Intl puts different spaces in numbers and times in different versions.
const text = (value: string) => value.replace(/[\u202f\u00a0]/g, ' ');

// No time zone, so the same day and time in every time zone.
const date = '2026-10-20T14:30';

function inLocale(locale: string | undefined) {
  return ({ children }: { children: ReactNode }) => (
    <LocaleProvider locale={locale}>{children}</LocaleProvider>
  );
}

test('uses the locale from LocaleProvider', () => {
  const { result } = renderHook(() => useFormat(), {
    wrapper: inLocale('nb-NO'),
  });
  const format = result.current;

  expect(format.formatDate(date)).toBe('20.10.2026');
  expect(format.formatDate(date, { dateStyle: 'long' })).toBe(
    '20. oktober 2026',
  );
  expect(format.formatDateTime(date)).toBe('20.10.2026, 14:30');
  expect(text(format.formatTime(date))).toBe('14:30');
  expect(text(format.formatCurrency(1234.5))).toBe('1 234,50 kr');
  expect(text(format.formatNumber(1234.5))).toBe('1 234,5');
});

test('gives formatRelativeTime with the locale', () => {
  const now = new Date('2026-10-20T14:30').getTime();
  const hourAgo = now - 60 * 60 * 1000;
  const { result } = renderHook(() => useFormat(), {
    wrapper: inLocale('nb-NO'),
  });

  expect(result.current.formatRelativeTime(hourAgo, { now })).toBe(
    'for 1 time siden',
  );
  expect(
    result.current.formatRelativeTime(hourAgo, { now, locale: 'en' }),
  ).toBe('1 hour ago');
});

test('an app object with the formatters from before still fits Formatters', () => {
  // Made before formatRelativeTime was added. Compiles without a cast.
  const before: Formatters = {
    formatDate: () => 'date',
    formatDateTime: () => 'date and time',
    formatTime: () => 'time',
    formatCurrency: () => 'currency',
    formatNumber: () => 'number',
  };

  expect(before.formatRelativeTime).toBeUndefined();
});

test('a locale in the options wins', () => {
  const { result } = renderHook(() => useFormat(), {
    wrapper: inLocale('nb-NO'),
  });
  const format = result.current;

  expect(format.formatDate(date, { locale: 'en-US' })).toBe('10/20/2026');
  expect(text(format.formatTime(date, { locale: 'en-US' }))).toBe('2:30 PM');
  expect(text(format.formatNumber(1234.5, { locale: 'en' }))).toBe('1,234.5');
  // `undefined` is the same as leaving it out.
  expect(format.formatDate(date, { locale: undefined })).toBe('20.10.2026');
});

test('works like the plain functions without a provider', () => {
  const { result } = renderHook(() => useFormat());
  const format = result.current;

  expect(format.formatDate(date)).toBe('2026-10-20');
  expect(format.formatDateTime(date)).toBe('2026-10-20 14:30');
  expect(text(format.formatTime(date))).toBe('14:30');
  expect(text(format.formatCurrency(1234.5))).toBe('NOK 1,234.50');
  expect(text(format.formatNumber(1234.5))).toBe('1,234.5');
});

test('gives the same functions until the locale changes', () => {
  let locale = 'nb-NO';
  const { result, rerender } = renderHook(() => useFormat(), {
    wrapper: ({ children }) => (
      <LocaleProvider locale={locale}>{children}</LocaleProvider>
    ),
  });
  const first = result.current;

  rerender();

  expect(result.current).toBe(first);

  locale = 'en-US';
  rerender();

  expect(result.current).not.toBe(first);
  expect(result.current.formatDate(date)).toBe('10/20/2026');
});
