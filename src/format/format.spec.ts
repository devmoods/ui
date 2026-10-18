import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatTime,
} from '.';

test('a date-only string is that day in local time, not midnight UTC', () => {
  // Midnight UTC would be 01:00 in Oslo and the day before in New York.
  expect(formatDateTime('2024-01-15')).toBe('2024-01-15 00:00');
  expect(formatDate('2024-01-15')).toBe('2024-01-15');
});

test('a full ISO string is shown in local time', () => {
  const iso = '2024-01-15T12:30:00Z';
  const local = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');

  expect(formatTime(iso)).toBe(
    `${pad(local.getHours())}:${pad(local.getMinutes())}`,
  );
});

test('Date objects and custom formats', () => {
  const date = new Date(2024, 0, 15, 9, 5, 7);

  expect(formatDate(date)).toBe('2024-01-15');
  expect(formatDate(date, { format: 'dd.MM.yyyy' })).toBe('15.01.2024');
  expect(formatDateTime(date)).toBe('2024-01-15 09:05');
  expect(formatTime(date)).toBe('09:05');
  expect(formatTime(date, { seconds: true })).toBe('09:05:07');
});

test('missing and invalid dates give a placeholder instead of crashing', () => {
  for (const date of [null, undefined, 'not a date', new Date('nope')]) {
    expect(formatDate(date)).toBe('');
    expect(formatDateTime(date)).toBe('');
    expect(formatTime(date)).toBe('--:--');
    expect(formatTime(date, { seconds: true })).toBe('--:--:--');
  }
});

test('formatCurrency', () => {
  expect(formatCurrency(1234.5)).toMatch(/1\s234,50/);
  expect(formatCurrency(10, { locale: 'en-US', currency: 'USD' })).toBe(
    '$10.00',
  );
});

test('formatCurrency without Intl falls back to the plain number', () => {
  const originalIntl = globalThis.Intl;
  // @ts-expect-error: simulate an environment without Intl
  delete globalThis.Intl;
  try {
    expect(formatCurrency(42)).toBe('42');
  } finally {
    globalThis.Intl = originalIntl;
  }
});

test('formatCurrency takes decimals and a sign', () => {
  expect(formatCurrency(1234.5, { fractionDigits: 0 })).toMatch(/1\s235/);
  expect(
    formatCurrency(10, {
      locale: 'en-US',
      currency: 'USD',
      signDisplay: 'exceptZero',
    }),
  ).toBe('+$10.00');
});

test('formatNumber', () => {
  expect(formatNumber(1234.567)).toMatch(/^1\s234,567$/);
  expect(formatNumber(1234.567, { maximumFractionDigits: 1 })).toMatch(
    /^1\s234,6$/,
  );
  expect(formatNumber(0.125, { style: 'percent', locale: 'en-US' })).toBe(
    '13%',
  );
  expect(formatNumber(1500, { notation: 'compact', locale: 'en-US' })).toBe(
    '1.5K',
  );
  // The same options again come from the cache.
  expect(formatNumber(1500, { notation: 'compact', locale: 'en-US' })).toBe(
    '1.5K',
  );
});
