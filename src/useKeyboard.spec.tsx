import { act, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { getVisibleArea } from './keyboard';
import { MobileNavigationStack } from './MobileNavigationStack';
import { useKeyboard } from './useKeyboard';

const scrollIntoView = vi.fn();
let viewport: EventTarget & {
  height: number;
  offsetTop: number;
  scale: number;
};

beforeEach(() => {
  viewport = Object.assign(new EventTarget(), {
    height: 768,
    offsetTop: 0,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('innerHeight', 768);
  Element.prototype.scrollIntoView = scrollIntoView;
  // jsdom has no layout, so nothing is over a field.
  document.elementFromPoint = () => null;
});

afterEach(() => {
  // Later tests must not start with an open keyboard, or with a page that the
  // keyboard has made lower. Measured here, as nothing may be mounted.
  act(() => (document.activeElement as HTMLElement).blur());
  vi.stubGlobal('innerHeight', 768);
  setViewport({ height: 768, offsetTop: 0, scale: 1 });
  getVisibleArea(window);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  scrollIntoView.mockClear();
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  Reflect.deleteProperty(document, 'elementFromPoint');
});

function setViewport(
  values: Partial<Pick<typeof viewport, 'height' | 'offsetTop' | 'scale'>>,
  event = 'resize',
) {
  act(() => {
    Object.assign(viewport, values);
    viewport.dispatchEvent(new Event(event));
  });
}

test('follows the keyboard, but not zoom or a web view with no height', () => {
  const { result, unmount } = renderHook(() => useKeyboard());

  expect(result.current).toEqual({ open: false, height: 0 });

  setViewport({ height: 468 });
  const open = result.current;

  expect(open).toEqual({ open: true, height: 300 });

  setViewport({ offsetTop: 100 }, 'scroll');
  setViewport({ height: 200, scale: 2 });
  setViewport({ height: 0, scale: 1 });

  expect(result.current).toBe(open);

  setViewport({ height: 418 });

  expect(result.current.height).toBe(350);

  // The bar over a hardware keyboard.
  setViewport({ height: 713 });

  expect(result.current).toEqual({ open: false, height: 0 });

  unmount();
});

test('measures again when the page shows again', () => {
  const { result } = renderHook(() => useKeyboard());
  setViewport({ height: 468 });
  viewport.height = 768;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });

  expect(result.current.open).toBe(false);
});

test('is closed on a server and without a visual viewport', () => {
  function State() {
    return <>{String(useKeyboard().open)}</>;
  }
  viewport.height = 400;

  expect(renderToString(<State />)).toBe('false');

  vi.stubGlobal('visualViewport', null);
  const { result } = renderHook(() => useKeyboard());

  expect(result.current.open).toBe(false);
});

// What WebKit says for a web view of 768px that fills the screen, when a
// keyboard of 300px is open and a field has focus.
describe('in iOS', () => {
  function setPage(innerHeight: number, clientHeight: number) {
    vi.stubGlobal('innerHeight', innerHeight);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      clientHeight,
    );
  }

  function focusField() {
    const field = document.body.appendChild(document.createElement('input'));
    act(() => field.focus());
    return field;
  }

  beforeEach(() => {
    vi.stubGlobal('outerHeight', 768);
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, { maxTouchPoints: { value: 5 } }),
    );
    setPage(768, 768);
  });

  afterEach(() => {
    document.querySelectorAll('body > input').forEach((el) => el.remove());
  });

  test('the keyboard is as tall when iOS moves the page, which cuts innerHeight', () => {
    const { result } = renderHook(() => useKeyboard());
    setViewport({ height: 468 });

    // `innerHeight` ends where the document ends.
    for (const offsetTop of [100, 290.6, 300]) {
      setPage(Math.round(768 - offsetTop), 768);
      setViewport({ offsetTop }, 'scroll');

      expect(result.current).toEqual({ open: true, height: 300 });
    }

    // In a long page there is more under the window, so nothing is cut.
    setPage(768, 768);
    setViewport({ offsetTop: 200 }, 'scroll');

    expect(result.current).toEqual({ open: true, height: 300 });

    setViewport({ height: 768, offsetTop: 0 });

    expect(result.current.open).toBe(false);
  });

  test('the stack stays over the keyboard when iOS has moved the page', () => {
    render(renderStack());
    const stack = screen.getByTestId('stack');
    placeStack(stack, { top: 0, height: 768 });
    act(() => screen.getByRole('textbox').focus());
    setViewport({ height: 468 });
    const letGo = vi.spyOn(stack, 'removeAttribute');

    for (const offsetTop of [100, 290.6, 300]) {
      setPage(Math.round(768 - offsetTop), 768);
      setViewport({ offsetTop }, 'scroll');

      expect(fitOf(stack)).toEqual({
        height: '468px',
        shift: `${offsetTop}px`,
      });
    }

    // Its full height for a moment would move what is scrolled to the end.
    expect(letGo).not.toHaveBeenCalled();
    expect(scrollIntoView).toHaveBeenCalledOnce();

    setPage(768, 768);
    setViewport({ height: 768, offsetTop: 0 });

    expect(fitOf(stack)).toBeNull();
  });

  test('the stack has no home indicator when the keyboard makes the page lower', () => {
    render(renderStack());
    const stack = screen.getByTestId('stack');
    placeStack(stack, { top: 0, height: 768 });
    act(() => screen.getByRole('textbox').focus());

    // `interactive-widget=resizes-content`, with a stack of 100dvh.
    placeStack(stack, { top: 0, height: 468 });
    setPage(468, 468);
    setViewport({ height: 468 });

    expect(fitOf(stack)).toEqual({ height: '468px', shift: '0px' });

    // From emojis back to letters.
    placeStack(stack, { top: 0, height: 500 });
    setPage(500, 500);
    setViewport({ height: 500 });

    expect(fitOf(stack)).toEqual({ height: '500px', shift: '0px' });

    placeStack(stack, { top: 0, height: 768 });
    setPage(768, 768);
    setViewport({ height: 768 });

    expect(fitOf(stack)).toBeNull();
  });

  test('the stack stays as it is when focus goes to another field, or leaves', () => {
    render(
      <MobileNavigationStack
        data-testid="stack"
        avoidKeyboard
        views={[
          {
            key: 'form',
            content: (
              <>
                <input aria-label="Name" />
                <input aria-label="Reply" />
              </>
            ),
          },
        ]}
        onBack={vi.fn()}
      />,
    );
    const stack = screen.getByTestId('stack');
    const [name, reply] = screen.getAllByRole('textbox');
    placeStack(stack, { top: 0, height: 468 });
    act(() => name.focus());
    setPage(468, 468);
    setViewport({ height: 468 });
    const letGo = vi.spyOn(stack, 'removeAttribute');

    act(() => reply.focus());
    act(() => reply.blur());

    expect(letGo).not.toHaveBeenCalled();
    expect(fitOf(stack)).toEqual({ height: '468px', shift: '0px' });
  });

  test('a lower page is only a keyboard with focus in a field, on a touch screen', () => {
    const { result } = renderHook(() => useKeyboard());
    const lower = (height: number) => {
      setPage(height, height);
      setViewport({ height });
    };

    lower(468);

    expect(result.current.open).toBe(false);

    // No other event comes with the focus.
    const field = focusField();

    expect(result.current).toEqual({ open: true, height: 300 });

    // The keyboard is still there for a moment.
    act(() => field.blur());
    lower(480);

    expect(result.current).toEqual({ open: true, height: 288 });

    // The bars of a browser.
    lower(668);

    expect(result.current.open).toBe(false);

    // Developer tools beside the page on a computer.
    lower(768);
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, { maxTouchPoints: { value: 0 } }),
    );
    act(() => field.focus());
    lower(468);

    expect(result.current.open).toBe(false);
  });

  test('is only right after the first close when it starts with the keyboard open', () => {
    // A width that no other test has, so nothing is known.
    vi.stubGlobal('innerWidth', 391);
    focusField();
    setPage(468, 468);
    viewport.height = 468;
    const { result } = renderHook(() => useKeyboard());

    expect(result.current.open).toBe(false);

    setPage(768, 768);
    setViewport({ height: 768 });
    setPage(468, 468);
    setViewport({ height: 468 });

    expect(result.current).toEqual({ open: true, height: 300 });
  });

  test('finds a field in a web component', () => {
    const { result } = renderHook(() => useKeyboard());
    const host = document.body.appendChild(document.createElement('div'));
    const field = document.createElement('textarea');
    host.attachShadow({ mode: 'open' }).append(field);
    act(() => field.focus());

    setPage(468, 468);
    setViewport({ height: 468 });

    expect(result.current.open).toBe(true);

    host.remove();
  });

  test('sees the keyboard when the app stops the focus event, and shows the field once', () => {
    const { result } = renderHook(() => useKeyboard());
    render(
      <MobileNavigationStack
        data-testid="stack"
        avoidKeyboard
        views={[
          {
            key: 'form',
            content: (
              <div onFocus={(event) => event.stopPropagation()}>
                <input aria-label="Reply" />
              </div>
            ),
          },
        ]}
        onBack={vi.fn()}
      />,
    );
    const stack = screen.getByTestId('stack');
    placeStack(stack, { top: 0, height: 468 });
    // Like a listener of an app that does not use React.
    stack.addEventListener('focusin', (event) => event.stopPropagation());
    setPage(468, 468);
    setViewport({ height: 468 });

    expect(result.current.open).toBe(false);

    act(() => screen.getByRole('textbox').focus());

    expect(result.current).toEqual({ open: true, height: 300 });
    expect(fitOf(stack)).toEqual({ height: '468px', shift: '0px' });
    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  /** The page is this tall in a web view of `width` and `outerHeight`. */
  function setWindow(width: number, outerHeight: number, height: number) {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('outerHeight', outerHeight);
    setPage(height, height);
    setViewport({ height });
  }

  test('does not count the bars of the browser as keyboard', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(390, 844, 800);

    // The bars come back.
    setWindow(390, 844, 730);
    const field = focusField();

    for (let times = 0; times < 2; times++) {
      setWindow(390, 844, 430);

      expect(result.current).toEqual({ open: true, height: 300 });

      act(() => field.blur());
      setWindow(390, 844, 730);

      expect(result.current.open).toBe(false);

      act(() => field.focus());
    }
  });

  test('has the full height when it gets lower in steps', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(391, 844, 800);
    focusField();

    // The bar over the keyboard comes first.
    setWindow(391, 844, 745);
    setWindow(391, 844, 500);

    expect(result.current).toEqual({ open: true, height: 300 });
  });

  test('measures again when the phone is turned without a keyboard', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(813, 375, 375);

    // Now there are bars.
    setWindow(375, 813, 635);
    focusField();
    setWindow(375, 813, 335);

    expect(result.current).toEqual({ open: true, height: 300 });
  });

  test('knows the full height when the phone is turned back with the keyboard open', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(812, 375, 375);
    const field = focusField();
    setWindow(812, 375, 170);

    expect(result.current).toEqual({ open: true, height: 205 });

    // Nothing is known about this size, so it guesses that there are no bars.
    setWindow(375, 812, 335);

    expect(result.current).toEqual({ open: true, height: 477 });

    setWindow(812, 375, 170);

    expect(result.current).toEqual({ open: true, height: 205 });

    // The guess is gone when the keyboard closes.
    setWindow(375, 812, 335);
    act(() => field.blur());
    setWindow(375, 812, 635);

    expect(result.current.open).toBe(false);

    act(() => field.focus());
    setWindow(375, 812, 335);

    expect(result.current).toEqual({ open: true, height: 300 });
  });

  test('leaves out the bars when it guesses after a turn', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(400, 800, 740);
    focusField();
    setWindow(400, 800, 440);

    // For a moment the page is as tall as before the turn.
    setWindow(400, 390, 440);
    setWindow(800, 390, 170);

    // 390 without the 60 of the bars.
    expect(result.current).toEqual({ open: true, height: 160 });
  });

  test('is closed when the web view itself gets lower', () => {
    const { result } = renderHook(() => useKeyboard());
    setWindow(401, 800, 800);
    focusField();
    setWindow(401, 800, 500);

    expect(result.current.open).toBe(true);

    setWindow(401, 500, 500);

    expect(result.current.open).toBe(false);
  });
});

/** The stack, as if it was laid out at this place without a keyboard. */
function placeStack(
  stack: HTMLElement,
  place: { top: number; height: number },
  heldAt: 'top' | 'bottom' = 'top',
) {
  vi.spyOn(stack, 'getBoundingClientRect').mockImplementation(() => {
    const { style } = stack;
    const fitted = stack.hasAttribute('data-over-keyboard');
    const shift = fitted
      ? parseFloat(style.getPropertyValue('--stack-shift'))
      : 0;
    const height = fitted
      ? parseFloat(style.getPropertyValue('--stack-height'))
      : place.height;
    const top = heldAt === 'top' ? 0 : place.height - height;
    return new DOMRect(0, place.top + top + shift, 390, height);
  });
}

const fitOf = (stack: HTMLElement) =>
  stack.hasAttribute('data-over-keyboard')
    ? {
        height: stack.style.getPropertyValue('--stack-height'),
        shift: stack.style.getPropertyValue('--stack-shift'),
      }
    : null;

function renderStack(avoidKeyboard = true, className?: string) {
  return (
    <MobileNavigationStack
      data-testid="stack"
      avoidKeyboard={avoidKeyboard}
      className={className}
      style={{ height: 768 }}
      views={[{ key: 'form', content: <input aria-label="Reply" /> }]}
      onBack={vi.fn()}
    />
  );
}

test('the stack fits over the keyboard, and gets its own height back', () => {
  const { rerender } = render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 0, height: 768 });
  const reply = screen.getByRole('textbox');
  act(() => reply.focus());

  setViewport({ height: 468 });

  expect(fitOf(stack)).toEqual({ height: '468px', shift: '0px' });
  expect(scrollIntoView.mock.contexts).toEqual([reply]);

  // iOS moves the page up. The user can have scrolled away from the field.
  setViewport({ offsetTop: 200 }, 'scroll');

  expect(fitOf(stack)).toEqual({ height: '468px', shift: '200px' });

  setViewport({ height: 300, scale: 2 });
  setViewport({ height: 0, scale: 1 });
  rerender(renderStack(true, 'other'));

  expect(fitOf(stack)).toEqual({ height: '468px', shift: '200px' });
  expect(scrollIntoView).toHaveBeenCalledOnce();

  // Emojis make the keyboard higher.
  setViewport({ height: 420 });

  expect(fitOf(stack)).toEqual({ height: '420px', shift: '200px' });
  expect(scrollIntoView).toHaveBeenCalledTimes(2);

  setViewport({ height: 768, offsetTop: 0 });

  expect(fitOf(stack)).toBeNull();
  expect(stack.getAttribute('style')).toBe('height: 768px;');
});

test('a stack under a header only loses what the keyboard covers', () => {
  render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 100, height: 500 });
  act(() => screen.getByRole('textbox').focus());
  setViewport({ height: 468 });

  expect(fitOf(stack)).toEqual({ height: '368px', shift: '0px' });

  setViewport({ offsetTop: 200 }, 'scroll');

  // 200 to 600, where the stack ends.
  expect(fitOf(stack)).toEqual({ height: '400px', shift: '100px' });
  expect(scrollIntoView).toHaveBeenCalledOnce();

  // The stack gets lower, but the keyboard is the same.
  setViewport({ offsetTop: 280 }, 'scroll');

  expect(fitOf(stack)).toEqual({ height: '320px', shift: '180px' });
  expect(scrollIntoView).toHaveBeenCalledOnce();
});

test('scrolls to the next field while the keyboard is open', () => {
  render(
    <MobileNavigationStack
      data-testid="stack"
      avoidKeyboard
      views={[
        {
          key: 'form',
          content: (
            <>
              <input aria-label="Name" />
              <input aria-label="Reply" />
              <button type="button">Send</button>
            </>
          ),
        },
      ]}
      onBack={vi.fn()}
    />,
  );
  placeStack(screen.getByTestId('stack'), { top: 0, height: 768 });
  const [name, reply] = screen.getAllByRole('textbox');
  act(() => name.focus());

  expect(scrollIntoView).not.toHaveBeenCalled();

  setViewport({ height: 468 });
  act(() => reply.focus());

  expect(scrollIntoView.mock.contexts).toEqual([name, reply]);

  act(() => screen.getByRole('button').focus());
  setViewport({ height: 768 });
  act(() => name.focus());

  expect(scrollIntoView).toHaveBeenCalledTimes(2);
});

test('a stack held at the bottom stays over the keyboard', () => {
  render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 0, height: 768 }, 'bottom');
  const edges = () => {
    const { top, bottom } = stack.getBoundingClientRect();
    return [top, bottom];
  };

  setViewport({ height: 468 });
  setViewport({ height: 468 });

  expect(edges()).toEqual([0, 468]);

  setViewport({ offsetTop: 100 }, 'scroll');
  setViewport({ height: 400 });

  expect(edges()).toEqual([100, 500]);

  setViewport({ height: 768, offsetTop: 0 });

  expect(fitOf(stack)).toBeNull();
});

test('follows the element of the stack when `as` changes, but not each render', () => {
  const stack = (as: 'div' | 'section', draft = '') => (
    <MobileNavigationStack
      as={as}
      // A new function on each render.
      ref={() => {}}
      data-testid="stack"
      avoidKeyboard
      views={[
        {
          key: 'form',
          content: <input aria-label="Reply" value={draft} readOnly />,
        },
      ]}
      onBack={vi.fn()}
    />
  );
  const { rerender, unmount } = render(stack('div'));
  const first = screen.getByTestId('stack');
  act(() => screen.getByRole('textbox').focus());
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 390, 768),
  );
  setViewport({ height: 468 });
  rerender(stack('div', 'Hi'));

  expect(scrollIntoView).toHaveBeenCalledOnce();

  rerender(stack('section'));
  const second = screen.getByTestId('stack');

  expect(second).not.toBe(first);
  expect(fitOf(first)).toBeNull();
  expect(fitOf(second)).toMatchObject({ height: '468px' });

  setViewport({ height: 400 });

  expect(fitOf(first)).toBeNull();
  expect(fitOf(second)).toMatchObject({ height: '400px' });

  unmount();

  expect(fitOf(second)).toBeNull();
});

test('measures the stack again when the phone is turned', () => {
  render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 0, height: 768 });
  setViewport({ height: 468 });
  placeStack(stack, { top: 0, height: 360 });
  vi.stubGlobal('innerHeight', 390);
  setViewport({ height: 200 });

  expect(fitOf(stack)).toEqual({ height: '200px', shift: '0px' });

  setViewport({ height: 200, offsetTop: 190 });

  expect(fitOf(stack)).toEqual({ height: '170px', shift: '190px' });
});

test('scrolls to the field again when the phone is turned, not for the bars of the browser', () => {
  render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 0, height: 768 });
  act(() => screen.getByRole('textbox').focus());
  setViewport({ height: 468 });

  expect(scrollIntoView).toHaveBeenCalledOnce();

  vi.stubGlobal('innerHeight', window.innerHeight + 50);
  setViewport({ height: 468 });

  expect(scrollIntoView).toHaveBeenCalledOnce();

  // The bars come back, and take some of what the user sees.
  vi.stubGlobal('innerHeight', window.innerHeight - 40);
  setViewport({ height: 428 });

  expect(scrollIntoView).toHaveBeenCalledOnce();

  vi.stubGlobal('innerWidth', window.innerWidth + 300);
  setViewport({ height: 468 });

  expect(scrollIntoView).toHaveBeenCalledTimes(2);
});

test('leaves a stack that is all under the keyboard, or turned off', () => {
  const { rerender, unmount } = render(renderStack());
  const stack = screen.getByTestId('stack');
  placeStack(stack, { top: 500, height: 200 });
  setViewport({ height: 468 });

  expect(fitOf(stack)).toBeNull();

  placeStack(stack, { top: 0, height: 700 });
  setViewport({ height: 460 });

  expect(fitOf(stack)).not.toBeNull();

  rerender(renderStack(false));

  expect(fitOf(stack)).toBeNull();

  setViewport({ height: 400 });

  expect(fitOf(stack)).toBeNull();

  unmount();
});

test.each([
  // The stack ends at 468, the bar starts at 440, and 4 for the focus ring.
  ['sticky', ['', '32px']],
  // Only something that stays in place while the page scrolls.
  ['static', ['']],
])('scrolls the field out from under a %s bar', (position, margins) => {
  render(
    <MobileNavigationStack
      data-testid="stack"
      avoidKeyboard
      views={[
        {
          key: 'form',
          content: (
            <>
              <input aria-label="Reply" />
              <footer style={{ position: position as 'sticky' }}>
                <button type="button">Send</button>
              </footer>
            </>
          ),
        },
      ]}
      onBack={vi.fn()}
    />,
  );
  placeStack(screen.getByTestId('stack'), { top: 0, height: 768 });
  const reply = screen.getByRole('textbox');
  const send = screen.getByRole('button');
  vi.spyOn(reply, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 420, 390, 40),
  );
  vi.spyOn(send.parentElement!, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 440, 390, 28),
  );
  document.elementFromPoint = () => send;
  const seen: string[] = [];
  scrollIntoView.mockImplementation(() =>
    seen.push(reply.style.scrollMarginBottom),
  );
  act(() => reply.focus());

  setViewport({ height: 468 });

  expect(seen).toEqual(margins);
  expect(reply.style.scrollMarginBottom).toBe('');

  scrollIntoView.mockReset();
});
