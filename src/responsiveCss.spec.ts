import {
  breakpointsCss,
  responsiveCss,
  responsiveToggle,
} from './responsiveCss';

test('responsiveCss leaves a single value as it is', () => {
  expect(responsiveCss('m', (x) => `var(--spacing-${x})`)).toBe(
    'var(--spacing-m)',
  );
});

test('responsiveCss turns numbers into px, also for a single value', () => {
  expect(responsiveCss(8, (x) => x)).toBe('8px');
  expect(responsiveCss([8, 8, 8], (x) => x)).toBe('8px');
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
  expect(breakpointsCss(['a', 'b', 'c'])).toBe(
    ':root{--dmk-bp-0:initial;--dmk-bp-1: ;--dmk-bp-2: ;}' +
      '@media b{:root{--dmk-bp-0: ;--dmk-bp-1:initial;--dmk-bp-2: ;}}' +
      '@media c{:root{--dmk-bp-0: ;--dmk-bp-1: ;--dmk-bp-2:initial;}}' +
      '@media print{:root{--dmk-bp-0: ;--dmk-bp-1: ;--dmk-bp-2:initial;}}',
  );
});

test('breakpointsCss always sets three variables', () => {
  // With two breakpoints, the desktop part is never used, like in
  // useResponsiveValue.
  expect(breakpointsCss(['a', 'b'])).toBe(
    ':root{--dmk-bp-0:initial;--dmk-bp-1: ;--dmk-bp-2: ;}' +
      '@media b{:root{--dmk-bp-0: ;--dmk-bp-1:initial;--dmk-bp-2: ;}}' +
      '@media print{:root{--dmk-bp-0: ;--dmk-bp-1:initial;--dmk-bp-2: ;}}',
  );
  // From the third breakpoint on, the desktop part is used.
  expect(breakpointsCss(['a', 'b', 'c', 'd'])).toContain(
    '@media d{:root{--dmk-bp-0: ;--dmk-bp-1: ;--dmk-bp-2:initial;}}',
  );
});

test('responsiveToggle makes the variable of the other value empty', () => {
  expect(responsiveToggle('mobile', [true, false, false])).toEqual({
    '--dmk-mobile-if-true':
      'var(--dmk-bp-0, var(--dmk-invalid)) var(--dmk-bp-1,) var(--dmk-bp-2,)',
    '--dmk-mobile-if-false':
      'var(--dmk-bp-0,) var(--dmk-bp-1, var(--dmk-invalid)) var(--dmk-bp-2, var(--dmk-invalid))',
  });
});
