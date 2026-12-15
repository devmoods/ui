import { act, renderHook } from '@testing-library/react';

import { useKeyboardInset } from './useKeyboardInset';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('does nothing without a visual viewport', () => {
  vi.stubGlobal('visualViewport', null);
  const { result } = renderHook(() =>
    useKeyboardInset(true, { current: null }),
  );
  expect(result.current).toBeUndefined();
});

test('measures only while open and removes every listener on close and unmount', () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 400,
    offsetTop: 100,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  const listen = vi.spyOn(viewport, 'addEventListener');
  const remove = vi.spyOn(viewport, 'removeEventListener');
  const removeWindow = vi.spyOn(window, 'removeEventListener');
  const panel = { current: document.createElement('div') };
  const { result, rerender, unmount } = renderHook(
    (open) => useKeyboardInset(open, panel),
    { initialProps: false },
  );
  expect(listen).not.toHaveBeenCalled();
  rerender(true);
  expect(result.current?.height).toBe(400);
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  vi.stubGlobal('innerHeight', 400);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(result.current).toBeUndefined();

  rerender(false);
  const update = listen.mock.calls[0][1];
  expect(remove).toHaveBeenCalledWith('scroll', update);
  expect(remove).toHaveBeenCalledWith('resize', update);
  expect(removeWindow).toHaveBeenCalledWith('resize', update);

  viewport.height = 250;
  rerender(true);
  expect(result.current?.height).toBe(250);
  unmount();
  const reopened = listen.mock.calls.at(-1)![1];
  expect(remove).toHaveBeenCalledWith('scroll', reopened);
  expect(remove).toHaveBeenCalledWith('resize', reopened);
  expect(removeWindow).toHaveBeenCalledWith('resize', reopened);
});
