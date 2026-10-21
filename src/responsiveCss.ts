import { type CSSProperties } from 'react';

import { type ResponsiveValue } from './useResponsiveValue';

/**
 * Turns a responsive value into one CSS value. The browser picks the part
 * for the screen size with the `--dmk-bp-N` variables from
 * `breakpointsCss`, so the server HTML is right at every screen size, and
 * the client renders the same value during hydration.
 *
 * Only the variable of the current breakpoint is `initial`, which makes
 * `var()` use its fallback. The others are empty.
 */
export function responsiveCss<T>(
  value: ResponsiveValue<T>,
  toCss: (value: T) => string | number,
): string | number {
  if (!Array.isArray(value)) {
    return toCss(value);
  }

  const values = value.map((item) => {
    const css = toCss(item);
    return typeof css === 'number' ? `${css}px` : css;
  });

  if (values.every((css) => css === values[0])) {
    return values[0];
  }

  return values.map((css, i) => `var(--dmk-bp-${i}, ${css})`).join(' ');
}

/**
 * Sets `--dmk-bp-N` for the theme breakpoints. Like `useResponsiveValue`,
 * the last breakpoint that matches wins, and the first one is used when
 * none match.
 */
export function breakpointsCss(breakpoints: string[]) {
  const select = (active: number) =>
    `:root{${breakpoints
      .map((_, i) => `--dmk-bp-${i}:${i === active ? 'initial' : ' '};`)
      .join('')}}`;

  return breakpoints
    .map((query, i) => (i === 0 ? select(0) : `@media ${query}{${select(i)}}`))
    .join('');
}

/**
 * A responsive on/off switch for CSS with many rules, used with `pick()`
 * from `_responsive.scss`. Put the result in the style attribute:
 *
 * ```scss
 * left: pick(mobile, 0, var(--sidebar-width));
 * ```
 *
 * `--{name}-if-true` is invalid where the value is true, so `var()` uses
 * its fallback there, and it is empty elsewhere. `--{name}-if-false` is the
 * other way round.
 */
export function responsiveToggle(
  name: string,
  value: ResponsiveValue<boolean>,
) {
  const toggle = (on: boolean) =>
    [0, 1, 2]
      .map((i) => {
        const isOn = (Array.isArray(value) ? value[i] : value) === on;
        return `var(--dmk-bp-${i},${isOn ? ' var(--dmk-invalid)' : ''})`;
      })
      .join(' ');

  return {
    [`--${name}-if-true`]: toggle(true),
    [`--${name}-if-false`]: toggle(false),
  } as CSSProperties;
}
