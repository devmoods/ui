import { act, renderHook } from '@testing-library/react';

import { useKeyboardInset } from './useKeyboardInset';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('does nothing without a visual viewport', () => {
  vi.stubGlobal('visualViewport', null);
  const { result } = renderHook(() => useKeyboardInset(true, true));
  act(() => result.current.ref!(document.createElement('div')));

  expect(result.current.style).toBeUndefined();
  expect(result.current.compact).toBe(false);
});

test('keeps the compact layout on close, then remeasures before reopening', () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 240,
    offsetTop: 60,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  const { result, rerender } = renderHook(
    ({ sheet, open }) => useKeyboardInset(sheet, open),
    { initialProps: { sheet: true, open: true } },
  );
  act(() => result.current.ref!(document.createElement('div')));
  const { style } = result.current;

  expect(style).toBeDefined();

  rerender({ sheet: true, open: false });
  viewport.height = window.innerHeight;
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });

  expect(result.current.style).toEqual(style);
  expect(result.current.compact).toBe(true);

  rerender({ sheet: true, open: true });

  expect(result.current.bottom).toBeUndefined();
  expect(result.current.compact).toBe(false);

  viewport.height = 240;
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });
  rerender({ sheet: false, open: true });

  expect(result.current.style).toBeUndefined();
  expect(result.current.compact).toBe(false);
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
  const panel = document.createElement('div');
  const { result, rerender, unmount } = renderHook(
    (open) => useKeyboardInset(true, open),
    { initialProps: false },
  );
  act(() => result.current.ref!(panel));

  expect(listen).not.toHaveBeenCalled();

  rerender(true);

  expect(result.current.bottom).toBe(window.innerHeight - 500);

  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
  vi.stubGlobal('innerHeight', 400);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });

  expect(result.current.bottom).toBeUndefined();

  rerender(false);
  const update = listen.mock.calls[0][1];

  expect(remove).toHaveBeenCalledWith('scroll', update);
  expect(remove).toHaveBeenCalledWith('resize', update);
  expect(removeWindow).toHaveBeenCalledWith('resize', update);

  viewport.height = 250;
  rerender(true);

  expect(result.current.compact).toBe(true);

  unmount();
  const reopened = listen.mock.calls.at(-1)![1];

  expect(remove).toHaveBeenCalledWith('scroll', reopened);
  expect(remove).toHaveBeenCalledWith('resize', reopened);
  expect(removeWindow).toHaveBeenCalledWith('resize', reopened);
});

test('gives the top of the visible area, which follows a pan', () => {
  const viewport = Object.assign(new EventTarget(), {
    height: 420,
    offsetTop: 150,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  const { result } = renderHook(() => useKeyboardInset(true, true));
  act(() => result.current.ref!(document.createElement('div')));

  expect(result.current.style).toMatchObject({ '--sheet-top': '150px' });

  viewport.offsetTop = 0;
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });

  expect(result.current.style).toMatchObject({ '--sheet-top': '0px' });
});

test.each([
  // iOS has moved the page, and `innerHeight` ends where the document ends.
  { innerHeight: 500, clientHeight: 700, offsetTop: 200, bottom: 100 },
  { innerHeight: 400, clientHeight: 700, offsetTop: 300, bottom: 0 },
  // `interactive-widget=resizes-content` makes the page lower.
  { innerHeight: 400, clientHeight: 400, offsetTop: 0, bottom: 0 },
])(
  'a sheet ends at the keyboard in iOS, with no home indicator: %o',
  ({ innerHeight, clientHeight, offsetTop, bottom }) => {
    const viewport = Object.assign(new EventTarget(), {
      height: 700,
      offsetTop: 0,
      scale: 1,
    });
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('innerHeight', 700);
    vi.stubGlobal('outerHeight', 700);
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, {
        maxTouchPoints: { value: 5 },
        vendor: { value: 'Apple Computer, Inc.' },
      }),
    );
    const field = document.body.appendChild(document.createElement('input'));
    const { result } = renderHook(() => useKeyboardInset(true, true));
    act(() => result.current.ref!(document.createElement('div')));

    expect(result.current.bottom).toBeUndefined();

    act(() => field.focus());
    vi.stubGlobal('innerHeight', innerHeight);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      clientHeight,
    );
    act(() => {
      Object.assign(viewport, { height: 400, offsetTop });
      viewport.dispatchEvent(new Event('resize'));
    });

    expect(result.current.style).toMatchObject({
      '--sheet-height': '400px',
      '--sheet-inset': `${bottom}px`,
      '--sheet-safe-area': '0px',
    });

    field.remove();
  },
);
