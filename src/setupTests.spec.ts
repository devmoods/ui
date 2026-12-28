// Each test starts with the mocks from setupTests.ts, also after a test that
// replaced them and did not clean up.
const ResizeObserverMock = globalThis.ResizeObserver;

const isDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

describe('matchMedia', () => {
  test.each(['first', 'second'])(
    'is false at the start of the %s test that spies on it',
    () => {
      expect(isDark()).toBe(false);

      vi.spyOn(window, 'matchMedia').mockImplementation(
        () => ({ matches: true }) as MediaQueryList,
      );

      expect(isDark()).toBe(true);
    },
  );

  test.each(['first', 'second'])(
    'is false at the start of the %s test that assigns it',
    () => {
      expect(isDark()).toBe(false);

      window.matchMedia = () => ({ matches: true }) as MediaQueryList;

      expect(isDark()).toBe(true);
    },
  );
});

describe('ResizeObserver', () => {
  test('stays after vi.unstubAllGlobals', () => {
    vi.stubGlobal('ResizeObserver', undefined);

    vi.unstubAllGlobals();

    expect(globalThis.ResizeObserver).toBe(ResizeObserverMock);
  });

  test.each(['first', 'second'])(
    'is there at the start of the %s test that removes it',
    () => {
      expect(globalThis.ResizeObserver).toBe(ResizeObserverMock);

      Object.assign(globalThis, { ResizeObserver: undefined });

      expect(globalThis.ResizeObserver).toBeUndefined();
    },
  );
});
