import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { ThemeProvider, useDarkMode } from './theme';
import { useStorageState } from './useStorageState';

beforeEach(() => {
  window.localStorage.clear();
});

test('returns the default and does not store it', () => {
  const { result } = renderHook(() => useStorageState('color', 'blue'));

  expect(result.current[0]).toBe('blue');
  expect(window.localStorage.getItem('color')).toBeNull();
});

test('reads and writes the stored value', () => {
  window.localStorage.setItem('color', '"red"');
  const { result } = renderHook(() => useStorageState('color', 'blue'));
  expect(result.current[0]).toBe('red');

  act(() => result.current[1]('green'));
  expect(result.current[0]).toBe('green');
  expect(window.localStorage.getItem('color')).toBe('"green"');

  act(() => result.current[1]((prev) => `${prev}!`));
  expect(window.localStorage.getItem('color')).toBe('"green!"');
});

test('follows a changing default until the user sets a value', () => {
  const { result, rerender } = renderHook(
    ({ fallback }) => useStorageState('mode', fallback),
    { initialProps: { fallback: 'dark' } },
  );

  rerender({ fallback: 'light' });
  expect(result.current[0]).toBe('light');

  act(() => result.current[1]((prev) => `${prev}-chosen`));
  rerender({ fallback: 'dark' });
  expect(result.current[0]).toBe('light-chosen');
});

test('setting undefined removes the stored value', () => {
  window.localStorage.setItem('color', '"red"');
  const { result } = renderHook(() =>
    useStorageState<string | undefined>('color', 'blue'),
  );

  act(() => result.current[1](undefined));

  expect(window.localStorage.getItem('color')).toBeNull();
});

test('a new key reads its own value instead of overwriting it', () => {
  window.localStorage.setItem('a', '"value a"');
  window.localStorage.setItem('b', '"value b"');
  const { result, rerender } = renderHook(
    ({ storageKey }) => useStorageState(storageKey, 'default'),
    { initialProps: { storageKey: 'a' } },
  );

  rerender({ storageKey: 'b' });

  expect(result.current[0]).toBe('value b');
  expect(window.localStorage.getItem('b')).toBe('"value b"');
});

test('keeps the same setter between renders', () => {
  const { result, rerender } = renderHook(
    ({ fallback }) => useStorageState('color', fallback),
    { initialProps: { fallback: 'blue' } },
  );
  const setter = result.current[1];

  rerender({ fallback: 'red' });

  expect(result.current[1]).toBe(setter);
});

test('falls back to the default on invalid JSON', () => {
  window.localStorage.setItem('color', '{not json');
  const { result } = renderHook(() => useStorageState('color', 'blue'));

  expect(result.current[0]).toBe('blue');
});

test('syncs changes and removals from other tabs', () => {
  const { result } = renderHook(() => useStorageState('color', 'blue'));
  const fireStorage = (key: string, newValue: string | null) =>
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key,
          newValue,
          storageArea: window.localStorage,
        }),
      );
    });

  fireStorage('color', '"red"');
  expect(result.current[0]).toBe('red');

  fireStorage('other', '"green"');
  fireStorage('color', '{not json');
  expect(result.current[0]).toBe('red');

  fireStorage('color', null);
  expect(result.current[0]).toBe('blue');
});

test('uses the default and does not store values outside the browser', async () => {
  window.localStorage.setItem('color', '"red"');
  vi.resetModules();
  vi.doMock('./dom', () => ({ canUseDOM: false }));
  try {
    const { useStorageState: useServerStorageState } =
      await import('./useStorageState');
    const { result } = renderHook(() => useServerStorageState('color', 'blue'));
    expect(result.current[0]).toBe('blue');

    act(() => result.current[1]('green'));
    expect(result.current[0]).toBe('green');
    expect(window.localStorage.getItem('color')).toBe('"red"');
  } finally {
    vi.doUnmock('./dom');
  }
});

describe('dark mode', () => {
  const originalMatchMedia = window.matchMedia;
  const setSystemDarkMode = (dark: boolean) => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: dark && query.includes('dark'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  };
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  function DarkModeState() {
    const [darkMode, setDarkMode] = useDarkMode();
    return (
      <button type="button" onClick={() => setDarkMode((prev) => !prev)}>
        {darkMode ? 'dark' : 'light'}
      </button>
    );
  }

  const renderApp = () =>
    render(
      <ThemeProvider allowDarkMode respectDefaultDarkMode>
        <DarkModeState />
      </ThemeProvider>,
    );

  test('follows the system setting until the user chooses', async () => {
    setSystemDarkMode(true);
    const first = renderApp();
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(window.localStorage.getItem('dmk-dark-mode')).toBeNull();
    first.unmount();

    // The system setting changed since the last visit.
    setSystemDarkMode(false);
    renderApp();
    expect(screen.getByRole('button')).toHaveTextContent('light');

    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(window.localStorage.getItem('dmk-dark-mode')).toBe('true');
  });
});
