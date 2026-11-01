import { useBreakpoints } from './theme';

export type ResponsiveValue<Value> = Value | [Value, Value, Value];

/**
 * The value for the current screen size. The server does not know the
 * screen and renders the desktop value, so phones switch after hydration.
 * Use it only for behavior. For sizes, spacing and layout, use responsive
 * props or CSS, which are right in the server HTML.
 */
export function useResponsiveValue<Value>(
  value: ResponsiveValue<Value>,
): Value {
  const breakpoints = useBreakpoints();

  if (Array.isArray(value)) {
    return getBreakpointValue(breakpoints, value);
  }

  return value;
}

type R<T> = ResponsiveValue<T>;
export function useResponsiveValues<A>(value: [R<A>]): [A];
export function useResponsiveValues<A, B>(value: [R<A>, R<B>]): [A, B];
export function useResponsiveValues<A, B, C>(value: [R<A>, R<B>, R<C>]): [A, B, C]; // prettier-ignore
export function useResponsiveValues<A, B, C, D>(value: [R<A>, R<B>, R<C>, R<D>]): [A, B, C, D]; // prettier-ignore
export function useResponsiveValues<A, B, C, D>(value: [R<A>, R<B>, R<C>, R<D>]): [A, B, C, D]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E>(value: [R<A>, R<B>, R<C>, R<D>, R<E>]): [A, B, C, D, E]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E, F>(value: [R<A>, R<B>, R<C>, R<D>, R<E>, R<F>]): [A, B, C, D, E, F]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E, F, G>(value: [R<A>, R<B>, R<C>, R<D>, R<E>, R<F>, R<G>]): [A, B, C, D, E, F, G]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E, F, G, H>(value: [R<A>, R<B>, R<C>, R<D>, R<E>, R<F>, R<G>, R<H>]): [A, B, C, D, E, F, G, H]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E, F, G, H, I>(value: [R<A>, R<B>, R<C>, R<D>, R<E>, R<F>, R<G>, R<H>, R<I>]): [A, B, C, D, E, F, G, H, I]; // prettier-ignore
export function useResponsiveValues<A, B, C, D, E, F, G, H, I, J>(value: [R<A>, R<B>, R<C>, R<D>, R<E>, R<F>, R<G>, R<H>, R<I>, R<J>]): [A, B, C, D, E, F, G, H, I, J]; // prettier-ignore
export function useResponsiveValues<T>(values: ResponsiveValue<T>[]): T[] {
  const breakpoints = useBreakpoints();

  return values.map((value) => {
    if (Array.isArray(value)) {
      return getBreakpointValue(breakpoints, value);
    }

    return value;
  });
}

function getBreakpointValue<T>(breakpoints: boolean[], value: T[]) {
  // Like the CSS: the last breakpoint that matches wins, and breakpoints
  // after the last value use the last value. When none match, like in
  // print, where the default queries are for screens, desktop is used.
  const index = breakpoints.lastIndexOf(true);
  return value[
    Math.min(index === -1 ? breakpoints.length - 1 : index, value.length - 1)
  ];
}
