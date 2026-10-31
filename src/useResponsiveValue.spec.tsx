import { renderHook } from '@testing-library/react';
import { type ReactNode } from 'react';

import { ThemeProvider, createTheme } from './theme';
import { useResponsiveValue, useResponsiveValues } from './useResponsiveValue';

function mockMatches(matches: (query: string) => boolean) {
  const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: matches(query),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  onTestFinished(() => matchMedia.mockRestore());
}

function withTheme(breakpoints?: string[]) {
  const theme = createTheme(breakpoints ? { breakpoints } : {});
  return ({ children }: { children: ReactNode }) => (
    <ThemeProvider theme={theme}>{children}</ThemeProvider>
  );
}

test('useResponsiveValue picks the value of the last matching breakpoint', () => {
  mockMatches((query) => !query.includes('1200px'));

  const { result } = renderHook(
    () => useResponsiveValues([['s', 'm', 'l'], 'x']),
    { wrapper: withTheme() },
  );

  expect(result.current).toEqual(['m', 'x']);
});

test('useResponsiveValue uses desktop when no breakpoint matches, like in print', () => {
  mockMatches(() => false);

  const { result } = renderHook(() => useResponsiveValue(['s', 'm', 'l']), {
    wrapper: withTheme(),
  });

  expect(result.current).toBe('l');
});

test('useResponsiveValue uses the last value for breakpoints after it', () => {
  mockMatches(() => true);

  const { result } = renderHook(() => useResponsiveValue(['s', 'm', 'l']), {
    wrapper: withTheme(['a', 'b', 'c', 'd']),
  });

  expect(result.current).toBe('l');
});

test('useResponsiveValue follows the default breakpoints without a ThemeProvider', () => {
  mockMatches((query) => query.endsWith('(min-width: 0px)'));

  const { result } = renderHook(() => useResponsiveValue(['s', 'm', 'l']));

  expect(result.current).toBe('s');
});
