import { describe, expect, it } from 'vitest';

import { formatCurrency, formatDate, formatPercentage, formatTime } from './formatting';

describe('formatting', () => {
  it('formats dates (localized)', () => {
    const value = new Date(Date.UTC(2025, 11, 21, 13, 45, 0));
    expect(
      formatDate(value, {
        locale: 'en-US',
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }),
    ).toBe('12/21/2025');
  });

  it('formats times (localized)', () => {
    const value = new Date(Date.UTC(2025, 11, 21, 13, 45, 0));
    expect(
      formatTime(value, {
        locale: 'en-US',
        timeZone: 'UTC',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    ).toBe('13:45');
  });

  it('formats currencies (localized)', () => {
    expect(
      formatCurrency(1234.56, {
        locale: 'en-US',
        currency: 'USD',
      }),
    ).toBe('$1,234.56');
  });

  it('formats percentages (localized)', () => {
    expect(formatPercentage(0.1234, { locale: 'en-US', maximumFractionDigits: 2 })).toBe('12.34%');
  });

  it('returns empty string for empty values', () => {
    expect(formatDate(null)).toBe('');
    expect(formatTime(undefined)).toBe('');
    expect(formatCurrency(NaN, { currency: 'USD' })).toBe('');
    expect(formatPercentage(Infinity)).toBe('');
  });
});

