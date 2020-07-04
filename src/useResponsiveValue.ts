import { useBreakpoints } from './theme';

export type ResponsiveValue<Value> = Value | [Value, Value, Value];

export function useResponsiveValue<Value>(
  value: ResponsiveValue<Value>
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
export function useResponsiveValues<T>(values: ResponsiveValue<T>[]): T[] {
  const breakpoints = useBreakpoints();

  return values.map(value => {
    if (Array.isArray(value)) {
      return getBreakpointValue(breakpoints, value);
    }

    return value;
  });
}

function getBreakpointValue<T>(breakpoints: boolean[], value: T[]) {
  for (let i = breakpoints.length - 1; i >= 0; i -= 1) {
    if (breakpoints[i]) {
      return value[i];
    }
  }

  throw new Error(
    'Invalid breakpoint config. At least one of them should have min-width: 0px'
  );
}
