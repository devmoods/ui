import { locales } from './store';

// Languages written right to left, for runtimes without `getTextInfo`.
const RIGHT_TO_LEFT = ['ar', 'he', 'fa', 'ur', 'ps', 'yi', 'dv', 'ckb', 'sd'];

function direction(tag: string) {
  const locale = new Intl.Locale(tag) as Intl.Locale & {
    getTextInfo?: () => { direction: string };
  };
  return (
    locale.getTextInfo?.().direction ??
    (RIGHT_TO_LEFT.includes(locale.language) ? 'rtl' : 'ltr')
  );
}

test('the locale picker only offers left-to-right languages', () => {
  // The library does not support right-to-left layout (see llms.txt), so the
  // storybook must not look like it does.
  expect(locales.filter((tag) => direction(tag) !== 'ltr')).toEqual([]);
});
