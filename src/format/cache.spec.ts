import { dateTimeFormat } from './intl';
import { formatNumber } from './number';

import { mockMachineZone } from '../testMachineZone';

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

test('dateTimeFormat makes a new formatter when the machine changes time zone', async () => {
  const machine = mockMachineZone('Africa/Lagos');

  try {
    const options = { day: 'numeric' } as const;
    const evening = Date.UTC(2026, 2, 3, 23, 30);
    const lagos = dateTimeFormat('en-x-zone', options);
    const utc = dateTimeFormat('en-x-zone', { timeZone: 'UTC' });

    expect(lagos.format(evening)).toBe('4');
    expect(dateTimeFormat('en-x-zone', options)).toBe(lagos);

    // Has the same offset as Lagos in January and July, but not in March.
    await machine.travelTo('Africa/Casablanca');

    expect(dateTimeFormat('en-x-zone', options).format(evening)).toBe('3');
    // A given time zone does not follow the machine.
    expect(dateTimeFormat('en-x-zone', { timeZone: 'UTC' })).toBe(utc);
  } finally {
    machine.restore();
  }
});

test('dates that are written together share one lookup of the time zone', async () => {
  const lookup = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');

  try {
    await Promise.resolve();
    dateTimeFormat('en', { day: 'numeric' });
    dateTimeFormat('en', { month: 'long' });

    expect(lookup).toHaveBeenCalledTimes(1);

    await Promise.resolve();
    dateTimeFormat('en', { day: 'numeric' });

    expect(lookup).toHaveBeenCalledTimes(2);
  } finally {
    lookup.mockRestore();
  }
});
