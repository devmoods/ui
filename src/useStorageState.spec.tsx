import { act, render, renderHook, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactElement, useLayoutEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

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
  // Another tab changes storage, and this tab gets a `storage` event.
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

  expect(result.current[0]).toBe('red');

  changeInOtherTab('other', '"green"');
  changeInOtherTab('color', '"green"', window.sessionStorage);

  expect(result.current[0]).toBe('red');

  changeInOtherTab('color', null);

  expect(result.current[0]).toBe('blue');
});

test('hooks with the same key in one tab stay in sync', () => {
  const { result } = renderHook(() => [
    useStorageState('color', 'blue'),
    useStorageState('color', 'blue'),
  ]);

  act(() => result.current[0][1]('red'));

  expect(result.current[1][0]).toBe('red');
});

test('works in memory when storage is full or blocked', () => {
  const setItem = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
  try {
    const { result } = renderHook(() => useStorageState('color', 'blue'));

    act(() => result.current[1]('red'));

    expect(result.current[0]).toBe('red');

    setItem.mockRestore();
    act(() => result.current[1]((prev) => `${prev}!`));

    expect(result.current[0]).toBe('red!');
    expect(window.localStorage.getItem('color')).toBe('"red!"');
  } finally {
    setItem.mockRestore();
  }
});

test('changes from other tabs win over a value kept in memory', () => {
  const { result } = renderHook(() => useStorageState('color', 'blue'));
  const setInMemory = (value: string) => {
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });
    act(() => result.current[1](value));
    setItem.mockRestore();

    expect(result.current[0]).toBe(value);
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

  expect(result.current[0]).toBe('green');

  setInMemory('red');
  window.localStorage.clear();
  sendStorageEvent(null, null);

  expect(result.current[0]).toBe('blue');
});

test('uses the default when storage cannot be read', () => {
  window.localStorage.setItem('color', '"red"');
  const getItem = vi
    .spyOn(Storage.prototype, 'getItem')
    .mockImplementation(() => {
      throw new Error('SecurityError');
    });
  try {
    const { result } = renderHook(() => useStorageState('color', 'blue'));

    expect(result.current[0]).toBe('blue');
  } finally {
    getItem.mockRestore();
  }
});

test('ignores storage events when storage is blocked', () => {
  const { result } = renderHook(() => useStorageState('color', 'blue'));
  // In a sandboxed iframe, reading `window.localStorage` throws.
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
    expect(result.current[0]).toBe('blue');
  } finally {
    window.removeEventListener('error', onError);
    localStorage.mockRestore();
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

describe('hydration', () => {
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

  test('renders the default first, then the stored value', async () => {
    function Count() {
      const [count] = useStorageState('count', 0);
      return <p>{count}</p>;
    }

    const { container, onRecoverableError, cleanup } =
      await serverRenderThenHydrate(<Count />, { count: '5' });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container).toHaveTextContent('5');

    cleanup();
  });

  test('a stored dark mode choice does not render the app again', async () => {
    function Mode() {
      const [darkMode] = useDarkMode();
      return <p>{darkMode ? 'dark' : 'light'}</p>;
    }

    for (const stored of ['true', 'false']) {
      window.localStorage.clear();
      const { container, onRecoverableError, cleanup } =
        await serverRenderThenHydrate(
          <ThemeProvider allowDarkMode respectDefaultDarkMode>
            <Mode />
          </ThemeProvider>,
          { 'dmk-dark-mode': stored },
        );

      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(container).toHaveTextContent(stored === 'true' ? 'dark' : 'light');

      cleanup();
    }
  });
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

test('a child layout effect saves with the new key and default', () => {
  function Child({
    save,
    enabled,
  }: {
    save: (fn: (prev: string) => string) => void;
    enabled: boolean;
  }) {
    useLayoutEffect(() => {
      if (enabled) {
        save((prev) => `${prev}!`);
      }
    }, [enabled, save]);
    return null;
  }

  function Parent({ name }: { name: string }) {
    const [, save] = useStorageState(name, name);
    return <Child enabled={name === 'new'} save={save} />;
  }
  const { rerender } = render(<Parent name="old" />);
  rerender(<Parent name="new" />);

  expect(localStorage.getItem('old')).toBeNull();
  expect(localStorage.getItem('new')).toBe('"new!"');
});
