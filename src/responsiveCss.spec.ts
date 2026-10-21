import { breakpointsCss, responsiveCss } from './responsiveCss';

test('responsiveCss leaves a single value as it is', () => {
  expect(responsiveCss('m', (x) => `var(--spacing-${x})`)).toBe(
    'var(--spacing-m)',
  );
  expect(responsiveCss(8, (x) => x)).toBe(8);
});

test('responsiveCss picks one part per breakpoint', () => {
  expect(responsiveCss([1, 2, 3], (x) => x)).toBe(
    'var(--dmk-bp-0, 1px) var(--dmk-bp-1, 2px) var(--dmk-bp-2, 3px)',
  );
  expect(responsiveCss([true, true, true], (x) => (x ? 'row' : 'column'))).toBe(
    'row',
  );
});

test('breakpointsCss makes only the last matching breakpoint initial', () => {
  expect(breakpointsCss(['all', '(min-width: 600px)'])).toBe(
    ':root{--dmk-bp-0:initial;--dmk-bp-1: ;}' +
      '@media (min-width: 600px){:root{--dmk-bp-0: ;--dmk-bp-1:initial;}}',
  );
});
