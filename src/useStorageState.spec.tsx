import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { ThemeProvider, useDarkMode } from './theme';
import { useStorageState } from './useStorageState';

beforeEach(() => {
  window.localStorage.clear();
});

test('reads, writes, removes, and follows changing defaults with a stable setter', () => {
  // Returns the default without storing it, and follows default changes until set.
  const first = renderHook(
    ({ fallback }) => useStorageState<string | undefined>('mode', fallback),
    { initialProps: { fallback: 'dark' } },
  );
  expect(first.result.current[0]).toBe('dark');
  expect(window.localStorage.getItem('mode')).toBeNull();
  const setter = first.result.current[1];

  first.rerender({ fallback: 'light' });
  expect(first.result.current[0]).toBe('light');
  expect(first.result.current[1]).toBe(setter);

  act(() => first.result.current[1]((prev) => `${prev}-chosen`));
  first.rerender({ fallback: 'dark' });
  expect(first.result.current[0]).toBe('light-chosen');
  expect(window.localStorage.getItem('mode')).toBe('"light-chosen"');
  first.unmount();

  // Reads stored value, updates by value and updater, and removes on undefined.
  window.localStorage.setItem('color', '"red"');
  const second = renderHook(() =>
    useStorageState<string | undefined>('color', 'blue'),
  );
  expect(second.result.current[0]).toBe('red');

  act(() => second.result.current[1]('green'));
  expect(second.result.current[0]).toBe('green');
  expect(window.localStorage.getItem('color')).toBe('"green"');

  act(() => second.result.current[1]((prev) => `${prev}!`));
  expect(window.localStorage.getItem('color')).toBe('"green!"');

  act(() => second.result.current[1](undefined));
  expect(window.localStorage.getItem('color')).toBeNull();
  second.unmount();
});

test('switches keys cleanly and falls back to the default on invalid JSON', () => {
  window.localStorage.setItem('a', '"value a"');
  window.localStorage.setItem('b', '"value b"');
  const keyed = renderHook(
    ({ storageKey }) => useStorageState(storageKey, 'default'),
    { initialProps: { storageKey: 'a' } },
  );
  keyed.rerender({ storageKey: 'b' });
  expect(keyed.result.current[0]).toBe('value b');
  expect(window.localStorage.getItem('b')).toBe('"value b"');
  keyed.unmount();

  window.localStorage.setItem('color', '{not json');
  const invalid = renderHook(() => useStorageState('color', 'blue'));
  expect(invalid.result.current[0]).toBe('blue');
  invalid.unmount();
});

test('syncs changes across hooks in the same tab and across other tabs', () => {
  const sameTab = renderHook(() => [
    useStorageState('color', 'blue'),
    useStorageState('color', 'blue'),
  ]);
  act(() => sameTab.result.current[0][1]('red'));
  expect(sameTab.result.current[1][0]).toBe('red');
  sameTab.unmount();

  window.localStorage.clear();
  const crossTab = renderHook(() => useStorageState('color', 'blue'));
  const changeInOtherTab = (
    key: string,
    newValue: string | null,
    storageArea = window.localStorage,
  ) =>
    act(() => {
      if (newValue == null) {
        storageArea.removeItem(key);
      } else {
        storageArea.setItem(key, newValue);
      }
      window.dispatchEvent(
        new StorageEvent('storage', { key, newValue, storageArea }),
      );
    });

  changeInOtherTab('color', '"red"');
  expect(crossTab.result.current[0]).toBe('red');

  changeInOtherTab('other', '"green"');
  changeInOtherTab('color', '"green"', window.sessionStorage);
  expect(crossTab.result.current[0]).toBe('red');

  changeInOtherTab('color', null);
  expect(crossTab.result.current[0]).toBe('blue');
  crossTab.unmount();
});

test('handles full, unreadable, or blocked storage gracefully', () => {
  // Falls back to in-memory state when setItem throws, and later persists.
  const setItem = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
  try {
    const quota = renderHook(() => useStorageState('color', 'blue'));
    act(() => quota.result.current[1]('red'));
    expect(quota.result.current[0]).toBe('red');

    setItem.mockRestore();
    act(() => quota.result.current[1]((prev) => `${prev}!`));
    expect(quota.result.current[0]).toBe('red!');
    expect(window.localStorage.getItem('color')).toBe('"red!"');
    quota.unmount();
  } finally {
    setItem.mockRestore();
  }

  // Changes and clears from other tabs win over an in-memory fallback value.
  window.localStorage.clear();
  const inMemory = renderHook(() => useStorageState('color', 'blue'));
  const setInMemory = (value: string) => {
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });
    try {
      act(() => inMemory.result.current[1](value));
    } finally {
      spy.mockRestore();
    }
    expect(inMemory.result.current[0]).toBe(value);
  };
  const sendStorageEvent = (key: string | null, newValue: string | null) =>
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key,
          newValue,
          storageArea: window.localStorage,
        }),
      );
    });

  setInMemory('red');
  window.localStorage.setItem('color', '"green"');
  sendStorageEvent('color', '"green"');
  expect(inMemory.result.current[0]).toBe('green');

  setInMemory('red');
  window.localStorage.clear();
  sendStorageEvent(null, null);
  expect(inMemory.result.current[0]).toBe('blue');
  inMemory.unmount();

  // Uses the default when getItem throws.
  window.localStorage.setItem('color', '"red"');
  const getItem = vi
    .spyOn(Storage.prototype, 'getItem')
    .mockImplementation(() => {
      throw new Error('SecurityError');
    });
  try {
    const unreadable = renderHook(() => useStorageState('color', 'blue'));
    expect(unreadable.result.current[0]).toBe('blue');
    unreadable.unmount();
  } finally {
    getItem.mockRestore();
  }

  // Ignores storage events when reading window.localStorage throws (sandboxed iframe).
  window.localStorage.clear();
  const blocked = renderHook(() => useStorageState('color', 'blue'));
  const localStorage = vi
    .spyOn(window, 'localStorage', 'get')
    .mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
  const onError = vi.fn((e: ErrorEvent) => e.preventDefault());
  window.addEventListener('error', onError);
  try {
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'color',
          newValue: '"red"',
          storageArea: window.sessionStorage,
        }),
      );
    });
    expect(onError).not.toHaveBeenCalled();
    expect(blocked.result.current[0]).toBe('blue');
  } finally {
    window.removeEventListener('error', onError);
    localStorage.mockRestore();
    blocked.unmount();
  }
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
    expect(result.current[0]).toBe('blue');
    expect(window.localStorage.getItem('color')).toBe('"red"');
  } finally {
    vi.doUnmock('./dom');
  }
});

test('hydrates stored values and dark mode without mismatch, and follows system dark mode until chosen', async () => {
  // The server does not know what the browser has stored. To act like it,
  // the value is stored after the server render.
  async function serverRenderThenHydrate(
    element: ReactElement,
    stored: Record<string, string>,
  ) {
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    document.body.appendChild(container);
    for (const [key, value] of Object.entries(stored)) {
      window.localStorage.setItem(key, value);
    }
    const onRecoverableError = vi.fn();
    const root = await act(async () =>
      hydrateRoot(container, element, { onRecoverableError }),
    );
    const cleanup = () => {
      act(() => root.unmount());
      container.remove();
    };
    return { container, onRecoverableError, cleanup };
  }

  function Count() {
    const [count] = useStorageState('count', 0);
    return <p>{count}</p>;
  }
  const hydratedCount = await serverRenderThenHydrate(<Count />, {
    count: '5',
  });
  expect(hydratedCount.onRecoverableError).not.toHaveBeenCalled();
  expect(hydratedCount.container).toHaveTextContent('5');
  hydratedCount.cleanup();

  function Mode() {
    const [darkMode] = useDarkMode();
    return <p>{darkMode ? 'dark' : 'light'}</p>;
  }
  for (const stored of ['true', 'false']) {
    window.localStorage.clear();
    const hydratedMode = await serverRenderThenHydrate(
      <ThemeProvider allowDarkMode respectDefaultDarkMode>
        <Mode />
      </ThemeProvider>,
      { 'dmk-dark-mode': stored },
    );
    expect(
      hydratedMode.onRecoverableError,
      `stored=${stored}`,
    ).not.toHaveBeenCalled();
    expect(hydratedMode.container, `stored=${stored}`).toHaveTextContent(
      stored === 'true' ? 'dark' : 'light',
    );
    hydratedMode.cleanup();
  }

  // Dark mode follows the system setting until the user explicitly chooses.
  window.localStorage.clear();
  const originalMatchMedia = window.matchMedia;
  const setSystemDarkMode = (dark: boolean) => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: dark && query.includes('dark'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  };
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

  try {
    setSystemDarkMode(true);
    const first = renderApp();
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(window.localStorage.getItem('dmk-dark-mode')).toBeNull();
    first.unmount();

    // The system setting changed since the last visit.
    setSystemDarkMode(false);
    const second = renderApp();
    expect(screen.getByRole('button')).toHaveTextContent('light');

    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(window.localStorage.getItem('dmk-dark-mode')).toBe('true');
    second.unmount();
  } finally {
    window.matchMedia = originalMatchMedia;
  }
});
