import { formatDateTime, formatNumber, formatRelativeTime } from '.';

import { uses12Hours } from '../dateLocale';
import { numberStyleFor } from '../numberStyle';

// `Intl` uses the language of the machine for a valid tag it does not know,
// like `sma`. The tests can not change the machine, so this acts like a
// machine set to Norwegian: a list with no known tag gives `nb`.
interface IntlClass {
  // oxlint-disable-next-line typescript/no-explicit-any -- TypeScript wants `any[]` in a class to extend
  new (...args: any[]): object;
  supportedLocalesOf(locales: string | string[]): string[];
}

function onNorwegianMachine<T extends IntlClass>(Real: T): T {
  return class extends Real {
    // oxlint-disable-next-line typescript/no-explicit-any -- see `IntlClass`
    constructor(...args: any[]) {
      const [locales, ...rest] = args;
      const list: string[] = locales == null ? [] : [locales].flat();
      super(Real.supportedLocalesOf(list).length ? list : 'nb', ...rest);
    }
  };
}

const real = {
  NumberFormat: Intl.NumberFormat,
  DateTimeFormat: Intl.DateTimeFormat,
  RelativeTimeFormat: Intl.RelativeTimeFormat,
};

beforeAll(() => {
  Object.assign(Intl, {
    NumberFormat: onNorwegianMachine(real.NumberFormat),
    DateTimeFormat: onNorwegianMachine(real.DateTimeFormat),
    RelativeTimeFormat: onNorwegianMachine(real.RelativeTimeFormat),
  });
});

afterAll(() => {
  Object.assign(Intl, real);
});

test('the fake machine is Norwegian', () => {
  expect(new Intl.NumberFormat('sma').format(1234.5)).toBe('1\u00a0234,5');
});

test('a tag Intl does not know is English, not the language of the machine', () => {
  expect(formatNumber(1234.5, { locale: 'sma' })).toBe('1,234.5');
  expect(numberStyleFor('sma').decimal).toBe('.');
  expect(uses12Hours('sma')).toBe(true);
  expect(
    formatDateTime(new Date(2026, 9, 20, 14, 5), { locale: 'sma' }),
  ).toMatch(/PM/);
  expect(formatRelativeTime(0, { now: 2 * 60_000, locale: 'sma' })).toBe(
    '2 minutes ago',
  );
});

test('a tag Intl knows still uses its own language', () => {
  expect(formatNumber(1234.5, { locale: 'nb' })).toBe('1\u00a0234,5');
  expect(numberStyleFor('nb').decimal).toBe(',');
});
