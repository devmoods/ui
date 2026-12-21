import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelativeTime,
  formatTime,
} from '.';

import { numberText } from '../numberText';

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

describe('dates and times in a locale', () => {
  // Local time, so the text is the same in every time zone.
  const date = new Date(2026, 9, 20, 14, 30, 7);
  // Intl puts a narrow no-break space before AM and PM in some versions.
  const text = (value: string) => value.replace(/[\u202f\u00a0]/g, ' ');

  test.each([
    ['nb-NO', '20.10.2026', '20. oktober 2026', '20.10.2026, 14:30', '14:30'],
    [
      'en-US',
      '10/20/2026',
      'October 20, 2026',
      '10/20/2026, 2:30 PM',
      '2:30 PM',
    ],
    ['de', '20.10.2026', '20. Oktober 2026', '20.10.2026, 14:30', '14:30'],
  ])('%s', (locale, short, long, dateTime, time) => {
    expect(formatDate(date, { locale })).toBe(short);
    expect(formatDate(date, { locale, dateStyle: 'long' })).toBe(long);
    expect(text(formatDateTime(date, { locale }))).toBe(dateTime);
    expect(text(formatDateTime(date, { locale, timeStyle: 'short' }))).toBe(
      dateTime,
    );
    expect(text(formatTime(date, { locale }))).toBe(time);
  });

  test('seconds, styles and time zones', () => {
    const locale = 'nb-NO';

    expect(formatTime(date, { locale, seconds: true })).toBe('14:30:07');
    expect(formatTime(date, { locale, timeStyle: 'medium' })).toBe('14:30:07');
    expect(formatDateTime(date, { locale, timeStyle: 'medium' })).toBe(
      '20.10.2026, 14:30:07',
    );
    expect(formatDateTime(date, { locale, dateStyle: 'long' })).toBe(
      '20. oktober 2026 kl. 14:30',
    );
    // The name of the time zone follows the time.
    expect(formatDateTime(date, { locale, timeStyle: 'long' })).toMatch(
      /^20\.10\.2026, 14:30:07 \S+/,
    );
    expect(formatDateTime(date, { locale, timeStyle: 'full' })).toMatch(
      /^20\.10\.2026, 14:30:07 \S+/,
    );
  });

  test('the hour has the same digits as in formatTime', () => {
    const morning = new Date(2026, 9, 20, 9, 5, 7);

    expect(formatTime(morning, { locale: 'nb' })).toBe('09:05');
    expect(formatDateTime(morning, { locale: 'nb' })).toBe('20.10.2026, 09:05');
    expect(formatDateTime(morning, { locale: 'nb', timeStyle: 'medium' })).toBe(
      '20.10.2026, 09:05:07',
    );
    // 12 hours, and Finnish, write the hour with one digit.
    expect(text(formatTime(morning, { locale: 'en-US' }))).toBe('9:05 AM');
    expect(text(formatDateTime(morning, { locale: 'en-US' }))).toBe(
      '10/20/2026, 9:05 AM',
    );
    expect(formatTime(morning, { locale: 'fi' })).toBe('9.05');
    expect(formatDateTime(morning, { locale: 'fi' })).toBe(
      '20.10.2026 klo 9.05',
    );
  });

  test.each(['ar-EG', 'fa', 'bn'])(
    'the time has the digits 0-9 in every helper in %s',
    (locale) => {
      const latin = /^[^\p{Nd}]*(?:[0-9][^\p{Nd}]*)+$/u;

      expect(formatTime(date, { locale })).toMatch(latin);
      expect(formatTime(date, { locale, seconds: true })).toMatch(latin);
      expect(formatDateTime(date, { locale })).toMatch(latin);
      expect(formatDateTime(date, { locale, dateStyle: 'long' })).toMatch(
        latin,
      );
      expect(formatDate(date, { locale })).toMatch(latin);
      expect(formatDate(date, { locale, dateStyle: 'long' })).toMatch(latin);
      // The time is the same text alone and with the date.
      expect(formatDateTime(date, { locale })).toContain(
        formatTime(date, { locale }),
      );
    },
  );

  test('a morning hour has the same digits alone and with the date', () => {
    const morning = new Date(2026, 9, 20, 9, 5, 7);

    // Chakma writes each of its own digits with two UTF-16 code units.
    for (const locale of ['ccp', 'ar-EG', 'nb', 'en-US']) {
      const time = formatTime(morning, { locale });
      const escaped = time.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      expect(formatDateTime(morning, { locale })).toMatch(
        new RegExp(`(^|[^0-9])${escaped}$`),
      );
    }
  });

  test('a date-fns format wins over the locale', () => {
    expect(formatDate(date, { locale: 'nb-NO', format: 'd. MMMM' })).toBe(
      '20. October',
    );
    expect(formatDateTime(date, { locale: 'nb-NO', format: 'd.M HH:mm' })).toBe(
      '20.10 14:30',
    );
  });

  test('a tag with _ works, and a tag that is not valid counts as none', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(formatDate(date, { locale: 'nb_NO' })).toBe('20.10.2026');
    expect(formatDate(date, { locale: 'not a tag' })).toBe('2026-10-20');
    expect(formatDateTime(date, { locale: 'not a tag' })).toBe(
      '2026-10-20 14:30',
    );
    expect(formatTime(date, { locale: 'not a tag' })).toBe('14:30');
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });

  test('missing and invalid dates are the same as without a locale', () => {
    for (const value of [null, 'not a date', new Date('nope')]) {
      expect(formatDate(value, { locale: 'nb-NO' })).toBe('');
      expect(formatDateTime(value, { locale: 'nb-NO' })).toBe('');
      expect(formatTime(value, { locale: 'nb-NO' })).toBe('--:--');
    }
  });
});

describe('time zones', () => {
  // 20:05 on 20 October in UTC. It is 21 October in Tokyo, and 16:05 in
  // New York. The tests can not set the time zone of the machine, so they
  // only use the timeZone option.
  const instant = new Date(Date.UTC(2026, 9, 20, 20, 5, 7));

  test('a moment is shown in the time zone', () => {
    const timeZone = 'Asia/Tokyo';

    expect(formatDateTime(instant, { timeZone })).toBe('2026-10-21 05:05');
    expect(formatDate(instant, { timeZone })).toBe('2026-10-21');
    expect(formatTime(instant, { timeZone })).toBe('05:05');
    expect(formatTime(instant, { timeZone, seconds: true })).toBe('05:05:07');
    expect(
      formatDateTime(instant, { timeZone, format: 'd.M.yyyy HH:mm:ss' }),
    ).toBe('21.10.2026 05:05:07');

    const ny = 'America/New_York';

    expect(formatDateTime(instant, { timeZone: ny })).toBe('2026-10-20 16:05');
    expect(formatDateTime('2026-10-20T20:05:07Z', { timeZone: ny })).toBe(
      '2026-10-20 16:05',
    );
    expect(formatDateTime('2026-10-20T22:05:07+02:00', { timeZone: ny })).toBe(
      '2026-10-20 16:05',
    );
  });

  test('a moment is shown in the time zone, in a locale', () => {
    const locale = 'nb-NO';
    const timeZone = 'Asia/Tokyo';

    expect(formatDateTime(instant, { locale, timeZone })).toBe(
      '21.10.2026, 05:05',
    );
    expect(formatDate(instant, { locale, timeZone })).toBe('21.10.2026');
    expect(formatDate(instant, { locale, timeZone, dateStyle: 'long' })).toBe(
      '21. oktober 2026',
    );
    expect(formatTime(instant, { locale, timeZone })).toBe('05:05');
    expect(
      formatDateTime(instant, { locale, timeZone, dateStyle: 'long' }),
    ).toBe('21. oktober 2026 kl. 05:05');
    expect(
      formatDateTime(instant, { locale, timeZone: 'UTC', timeStyle: 'long' }),
    ).toBe('20.10.2026, 20:05:07 UTC');
  });

  test('a clock time without a time zone is shown as written', () => {
    const timeZone = 'Asia/Tokyo';

    expect(formatDate('2026-10-20', { timeZone })).toBe('2026-10-20');
    expect(formatDate('2026-10-20', { timeZone, locale: 'nb' })).toBe(
      '20.10.2026',
    );
    expect(formatDateTime('2026-10-20T23:30', { timeZone })).toBe(
      '2026-10-20 23:30',
    );
    expect(formatTime('2026-10-20 23:30', { timeZone, locale: 'nb' })).toBe(
      '23:30',
    );
  });

  test('a time zone that is not known is the time zone of the machine', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(formatDateTime(instant, { timeZone: 'Mars/Olympus' })).toBe(
      formatDateTime(instant),
    );
    expect(formatTime(instant, { timeZone: 'Mars/Olympus' })).toBe(
      formatTime(instant),
    );
    expect(warn).toHaveBeenCalledTimes(1);

    warn.mockRestore();
  });
});

test('formatCurrency', () => {
  expect(formatCurrency(1234.5, { locale: 'nb' })).toBe(
    '1\u00a0234,50\u00a0kr',
  );
  expect(formatCurrency(10, { locale: 'en-US', currency: 'USD' })).toBe(
    '$10.00',
  );
});

test('formatNumber, formatCurrency and formatRelativeTime clean the locale', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const now = new Date(2026, 0, 1, 12);
  const hourAgo = new Date(2026, 0, 1, 11);

  expect(formatNumber(1234.5, { locale: 'nb_NO' })).toBe('1\u00a0234,5');
  expect(formatCurrency(10, { locale: 'en_US', currency: 'USD' })).toBe(
    '$10.00',
  );
  expect(formatRelativeTime(hourAgo, { now, locale: 'nb_NO' })).toBe(
    'for 1 time siden',
  );

  // An empty or broken tag counts as none
  for (const locale of ['', 'not a tag!']) {
    expect(formatNumber(1234.5, { locale })).toBe('1,234.5');
    expect(formatCurrency(10, { locale })).toBe('NOK\u00a010.00');
    expect(formatRelativeTime(hourAgo, { now, locale })).toBe('1 hour ago');
  }
  warn.mockRestore();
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

test('formatCurrency without a locale is English, in NOK', () => {
  // Pinned, so the fallback does not change by accident.
  expect(formatCurrency(1234.5)).toBe('NOK\u00a01,234.50');
  expect(formatCurrency(1234.5, { locale: undefined })).toBe(
    'NOK\u00a01,234.50',
  );
  expect(formatCurrency(10, { currency: 'USD' })).toBe('$10.00');
});

test('formatCurrency with a code that is not a currency gives the plain number', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  expect(formatCurrency(1234.5, { currency: '' })).toBe('1,234.50');
  expect(formatCurrency(1234.5, { currency: 'kr', locale: 'nb' })).toBe(
    '1\u00a0234,50',
  );
  expect(formatCurrency(1234.5, { currency: 'kr', fractionDigits: 0 })).toBe(
    '1,235',
  );
  expect(formatCurrency(-0.001, { currency: 'kr' })).toBe('0.00');
  expect(formatCurrency(5, { currency: 'kr', signDisplay: 'exceptZero' })).toBe(
    '+5.00',
  );
  // Once per code, not once per amount.
  expect(warn).toHaveBeenCalledTimes(2);
  expect(warn).toHaveBeenCalledWith(
    '@devmoods/ui: "kr" is not a currency code. Use one like "NOK".',
  );
  // Any three letters are a code to Intl.
  expect(formatCurrency(10, { currency: 'usd' })).toBe('$10.00');

  warn.mockRestore();
});

test('formatCurrency takes decimals and a sign', () => {
  expect(formatCurrency(1234.5, { fractionDigits: 0 })).toBe('NOK\u00a01,235');
  expect(
    formatCurrency(10, {
      locale: 'en-US',
      currency: 'USD',
      signDisplay: 'exceptZero',
    }),
  ).toBe('+$10.00');
});

test('formatNumber', () => {
  expect(formatNumber(1234.567, { locale: 'nb' })).toBe('1\u00a0234,567');
  expect(formatNumber(1234.567, { maximumFractionDigits: 1 })).toBe('1,234.6');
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

test('formatNumber without a locale is English', () => {
  // Pinned, so the fallback does not change by accident.
  expect(formatNumber(1234.5)).toBe('1,234.5');
  expect(formatNumber(1234.5, { locale: undefined })).toBe('1,234.5');
  expect(formatNumber(-0.5, { style: 'percent' })).toBe('-50%');
});

test('a number that rounds to zero has no minus', () => {
  expect(formatNumber(-0.0001)).toBe('0');
  expect(formatNumber(-0)).toBe('0');
  expect(formatNumber(-0.004, { maximumFractionDigits: 2 })).toBe('0');
  expect(formatNumber(-0.0001, { style: 'percent' })).toBe('0%');
  expect(formatNumber(-0.01, { maximumFractionDigits: 2 })).toBe('-0.01');
  // A sign the caller asks for is kept.
  expect(formatNumber(-0.0001, { signDisplay: 'always' })).toBe('-0');

  // The rounding mode decides, not the size of the number. The TypeScript
  // lib here does not know `roundingMode` yet.
  const rounded = (roundingMode: string) =>
    formatNumber(-0.1, {
      maximumFractionDigits: 0,
      roundingMode,
    } as Intl.NumberFormatOptions);

  expect(rounded('floor')).toBe('-1');
  expect(rounded('ceil')).toBe('0');
  expect(formatCurrency(-0.001, { locale: 'en-US', currency: 'USD' })).toBe(
    '$0.00',
  );
});

test('a number that rounds to zero has no sign in right-to-left locales', () => {
  // Intl puts a direction mark next to the minus in these locales, and some
  // use other digits, like `٠` and `۰`.
  for (const locale of ['ar', 'ar-EG', 'he', 'fa']) {
    expect(formatNumber(-0.0001, { locale })).toBe(formatNumber(0, { locale }));
    expect(formatCurrency(-0.001, { locale })).toBe(
      formatCurrency(0, { locale }),
    );
    // Amounts that are not zero keep their sign.
    expect(formatNumber(-1, { locale })).not.toBe(formatNumber(1, { locale }));
    expect(formatCurrency(-1, { locale })).not.toBe(
      formatCurrency(1, { locale }),
    );
  }
});

test('an accounting amount that rounds to zero has no parentheses', () => {
  const accounting = {
    style: 'currency',
    currency: 'USD',
    currencySign: 'accounting',
  } as const;

  expect(formatNumber(-0.001, accounting)).toBe('$0.00');
  expect(formatNumber(-0.01, accounting)).toBe('($0.01)');
});

test('a number with more integer digits that rounds to zero has no minus', () => {
  const options = { minimumIntegerDigits: 2, minimumFractionDigits: 3 };

  expect(formatNumber(-0.0001, options)).toBe('00.000');
  expect(formatNumber(-0.01, options)).toBe('-00.010');
});

test('formatNumber keeps the minus on -Infinity and in other notations', () => {
  expect(formatNumber(-Infinity)).toBe('-∞');
  expect(formatNumber(-0.0001, { notation: 'scientific' })).toBe('-1E-4');
  expect(formatNumber(-0, { notation: 'compact' })).toBe('0');
});

test('numberText of a number that rounds to zero has no minus', () => {
  expect(numberText(-1e-30, 'nb')).toBe('0');
  expect(numberText(-0, undefined)).toBe('0');
  expect(numberText(-0.5, 'nb')).toBe('−0,5');
});

describe('formatRelativeTime', () => {
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const ago = (ms: number) => now - ms;
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  test('picks the largest whole unit', () => {
    expect(formatRelativeTime(ago(59_000), { now })).toBe('now');
    expect(formatRelativeTime(ago(MINUTE), { now })).toBe('1 minute ago');
    expect(formatRelativeTime(ago(59 * MINUTE), { now })).toBe(
      '59 minutes ago',
    );
    // Counted whole, not rounded up.
    expect(formatRelativeTime(ago(HOUR + 50 * MINUTE), { now })).toBe(
      '1 hour ago',
    );
    expect(formatRelativeTime(ago(DAY), { now })).toBe('1 day ago');
    expect(formatRelativeTime(ago(13 * DAY), { now })).toBe('1 week ago');
    expect(formatRelativeTime(ago(60 * DAY), { now })).toBe('2 months ago');
    expect(formatRelativeTime(ago(800 * DAY), { now })).toBe('2 years ago');
  });

  test('times ahead are rounded up, so they never read sooner', () => {
    expect(formatRelativeTime(now + 30_000, { now })).toBe('now');
    expect(formatRelativeTime(now + MINUTE, { now })).toBe('in 1 minute');
    expect(formatRelativeTime(now + HOUR + 59 * MINUTE, { now })).toBe(
      'in 2 hours',
    );
    expect(formatRelativeTime(now + 47 * HOUR, { now })).toBe('in 2 days');
    // Exactly 2 days ahead, a moment after the render.
    expect(formatRelativeTime(now + 2 * DAY - 1, { now })).toBe('in 2 days');
    // Rounding up into the next unit uses that unit.
    expect(formatRelativeTime(now + 59 * MINUTE + 30_000, { now })).toBe(
      'in 1 hour',
    );
    expect(formatRelativeTime(now + 23 * HOUR + 59 * MINUTE, { now })).toBe(
      'in 1 day',
    );
    expect(formatRelativeTime(now + 400 * DAY, { now })).toBe('in 2 years');
  });

  test('takes a Date, an ISO string or a number, and new Date() as now', () => {
    const date = new Date(ago(5 * MINUTE));

    expect(formatRelativeTime(date, { now: new Date(now) })).toBe(
      '5 minutes ago',
    );
    expect(formatRelativeTime(date.toISOString(), { now })).toBe(
      '5 minutes ago',
    );
    expect(formatRelativeTime(new Date())).toBe('now');
  });

  test('uses the locale and style', () => {
    expect(formatRelativeTime(ago(5 * MINUTE), { now, locale: 'nb' })).toBe(
      'for 5 minutter siden',
    );
    expect(formatRelativeTime(ago(30_000), { now, locale: 'nb' })).toBe('nå');
    expect(formatRelativeTime(ago(3 * HOUR), { now, style: 'narrow' })).toBe(
      '3h ago',
    );
  });

  test('is empty for missing and invalid dates', () => {
    expect(formatRelativeTime(null)).toBe('');
    expect(formatRelativeTime(undefined)).toBe('');
    expect(formatRelativeTime('not a date')).toBe('');
    expect(formatRelativeTime(NaN)).toBe('');
    expect(formatRelativeTime(0, { now: NaN })).toBe('');
    expect(formatRelativeTime(0, { now: new Date(NaN) })).toBe('');
  });
});

// Local times, so the test holds in every time zone.
test('formatRelativeTime counts whole days for a date without a time', () => {
  const afternoon = new Date(2026, 11, 11, 15, 0);
  const lateNight = new Date(2026, 11, 11, 23, 30);
  const text = (date: string, now = afternoon) =>
    formatRelativeTime(date, { now });

  expect(text('2026-12-11')).toBe('today');
  expect(text('2026-12-10')).toBe('yesterday');
  expect(text('2026-12-12')).toBe('tomorrow');
  expect(text('2026-12-12', lateNight)).toBe('tomorrow');
  expect(text('2026-12-14')).toBe('in 3 days');
  expect(text('2026-12-05')).toBe('6 days ago');
  expect(text('2026-11-20')).toBe('3 weeks ago');
  expect(text('2026-12-25')).toBe('in 2 weeks');
  expect(text('2025-12-11')).toBe('1 year ago');
  expect(
    formatRelativeTime('2026-12-12', { now: afternoon, locale: 'nb' }),
  ).toBe('i morgen');
  // With a time, it is still the time until then.
  expect(text('2026-12-12T00:00', lateNight)).toBe('in 30 minutes');
});
