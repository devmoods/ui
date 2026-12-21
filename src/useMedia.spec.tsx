import { act, renderHook } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';

import { useMedia } from './useMedia';

test('useMedia', () => {
  const { result } = renderHook(() =>
    useMedia(['(min-width: 0px)', '(min-width: 300px)', '(min-width: 600px)']),
  );

  expect(result.current).toEqual([false, false, false]);
});

test('useMedia hydrates server HTML without a mismatch', async () => {
  function Wide() {
    return (
      <output>{useMedia('(min-width: 600px)') ? 'wide' : 'narrow'}</output>
    );
  }

  // What a server, which has no screen, renders: as if the query matches.
  const container = document.createElement('div');
  container.innerHTML = '<output>wide</output>';

  const onRecoverableError = vi.fn();
  await act(async () => {
    hydrateRoot(container, <Wide />, { onRecoverableError });
  });

  expect(onRecoverableError).not.toHaveBeenCalled();
  // After hydration it shows the real value. matchMedia is mocked to false.
  expect(container.textContent).toBe('narrow');
});

test('useMedia renders once on mount when nothing changed', () => {
  let renders = 0;
  renderHook(() => {
    renders++;
    return useMedia(['(min-width: 300px)', '(min-width: 600px)']);
  });

  expect(renders).toBe(1);
});

test('useMedia updates when a query starts to match', () => {
  const listeners: Array<() => void> = [];
  let matches = false;
  const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        get matches() {
          return matches;
        },
        media: query,
        addEventListener: (_: string, listener: () => void) =>
          listeners.push(listener),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );

  let renders = 0;
  const { result, unmount } = renderHook(() => {
    renders++;
    return useMedia('(min-width: 600px)');
  });

  expect(result.current).toBe(false);

  // A change event where the value is still the same does not render.
  act(() => listeners.forEach((listener) => listener()));

  expect(renders).toBe(1);

  matches = true;
  act(() => listeners.forEach((listener) => listener()));

  expect(result.current).toBe(true);
  expect(renders).toBe(2);

  unmount();
  matchMedia.mockRestore();
});
