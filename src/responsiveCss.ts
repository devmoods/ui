import { type CSSProperties } from 'react';

/**
 * Turns a responsive value into one CSS value. The browser picks the part
 * for the screen size with the `--dmk-bp-N` variables from
 * `breakpointsCss`, so the server HTML is right at every screen size, and
 * the client renders the same value during hydration. Numbers become `px`.
 *
 * Only the variable of the current breakpoint is `initial`, which makes
 * `var()` use its fallback. The others are empty.
 */
export function responsiveCss<T>(
  // `ResponsiveValue<T>`, written out: an import of useResponsiveValue.ts
  // would make an import cycle through theme.tsx.
  value: T | [T, T, T],
  toCss: (value: T) => string | number,
): string {
  const css = (item: T) => {
    const result = toCss(item);
    return typeof result === 'number' ? `${result}px` : result;
  };

  if (!Array.isArray(value)) {
    return css(value);
  }

  const values = value.map(css);

  if (values.every((item) => item === values[0])) {
    return values[0];
  }

  return values.map((item, i) => `var(--dmk-bp-${i}, ${item})`).join(' ');
}

/**
 * Sets `--dmk-bp-0` to `--dmk-bp-2` for the theme breakpoints. The first
 * breakpoint is the base, and the last one that matches wins. A responsive
 * value has three parts, so breakpoints after the third use the last part.
 * Print uses the last breakpoint, like a desktop screen.
 *
 * `_breakpoints.scss` has the same CSS for the default breakpoints.
 */
export function breakpointsCss(breakpoints: string[]) {
  const select = (active: number) =>
    `:root{${[0, 1, 2]
      .map(
        (i) => `--dmk-bp-${i}:${i === Math.min(active, 2) ? 'initial' : ' '};`,
      )
      .join('')}}`;

  return [
    select(0),
    ...breakpoints
      .slice(1)
      .map((query, i) => `@media ${query}{${select(i + 1)}}`),
    `@media print{${select(breakpoints.length - 1)}}`,
  ].join('');
}

/**
 * A responsive on/off switch for CSS with many rules, used with `pick()`
 * from `_responsive.scss`. Put the result in the style attribute:
 *
 * ```scss
 * left: pick(sidebar-mobile, 0, var(--sidebar-width));
 * ```
 *
 * `--dmk-{name}-if-true` is invalid where the value is true, so `var()`
 * uses its fallback there, and it is empty elsewhere. `--dmk-{name}-if-false`
 * is the other way round. For a single boolean, use the `toggle()` mixin in
 * the CSS instead.
 */
export function responsiveToggle(
  name: string,
  value: [boolean, boolean, boolean],
) {
  const toggle = (on: boolean) =>
    value
      .map(
        (item, i) =>
          `var(--dmk-bp-${i},${item === on ? ' var(--dmk-invalid)' : ''})`,
      )
      .join(' ');

  return {
    [`--dmk-${name}-if-true`]: toggle(true),
    [`--dmk-${name}-if-false`]: toggle(false),
  } as CSSProperties;
}
