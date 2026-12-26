import { dateTimeFormat } from './intl';
import { formatNumber } from './number';

test('formatNumber bounds its Intl.NumberFormat cache', () => {
  const spy = vi.spyOn(Intl, 'NumberFormat');

  try {
    formatNumber(1, { locale: 'en-x-cap0' });
    const afterFirst = spy.mock.calls.length;

    // A repeat within the cap is served from the cache.
    formatNumber(1, { locale: 'en-x-cap0' });

    expect(spy.mock.calls.length).toBe(afterFirst);

    // Filling past the cap evicts the oldest entry so memory stays bounded.
    for (let i = 1; i <= 250; i++) {
      formatNumber(1, { locale: `en-x-cap${i}` });
    }
    const beforeRepeat = spy.mock.calls.length;

    formatNumber(1, { locale: 'en-x-cap0' });

    expect(spy.mock.calls.length).toBeGreaterThan(beforeRepeat);
  } finally {
    spy.mockRestore();
  }
});

test('dateTimeFormat bounds its Intl.DateTimeFormat cache', () => {
  const spy = vi.spyOn(Intl, 'DateTimeFormat');

  try {
    dateTimeFormat('en-x-dt0', { year: 'numeric' });
    const afterFirst = spy.mock.calls.length;

    dateTimeFormat('en-x-dt0', { year: 'numeric' });

    expect(spy.mock.calls.length).toBe(afterFirst);

    for (let i = 1; i <= 250; i++) {
      dateTimeFormat(`en-x-dt${i}`, { year: 'numeric' });
    }
    const beforeRepeat = spy.mock.calls.length;

    dateTimeFormat('en-x-dt0', { year: 'numeric' });

    expect(spy.mock.calls.length).toBeGreaterThan(beforeRepeat);
  } finally {
    spy.mockRestore();
  }
});

test('dateTimeFormat makes a new formatter when the machine changes time zone', () => {
  const offset = vi.spyOn(Date.prototype, 'getTimezoneOffset');

  try {
    offset.mockReturnValue(-60);
    const oslo = dateTimeFormat('en-x-zone', { hour: 'numeric' });
    const utc = dateTimeFormat('en-x-zone', { timeZone: 'UTC' });

    expect(dateTimeFormat('en-x-zone', { hour: 'numeric' })).toBe(oslo);

    offset.mockReturnValue(300);

    expect(dateTimeFormat('en-x-zone', { hour: 'numeric' })).not.toBe(oslo);
    // A given time zone does not follow the machine.
    expect(dateTimeFormat('en-x-zone', { timeZone: 'UTC' })).toBe(utc);
  } finally {
    offset.mockRestore();
  }
});
