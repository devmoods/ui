import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

import { CommandPalette } from './CommandPalette';
import { getVisibleArea } from './keyboard';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Modal } from './Modal';
import { Picker } from './Picker';
import { useKeyboard } from './useKeyboard';
import { useKeyboardInset } from './useKeyboardInset';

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
    // By the standard, as nothing here scrolls the window.
    Object.assign(viewport, { pageTop: viewport.offsetTop });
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
      Object.create(navigator, {
        maxTouchPoints: { value: 5 },
        vendor: { value: 'Apple Computer, Inc.' },
      }),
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

// What an iPhone with iOS 27 says in the web view of an app. The names and the
// order of the events are from the phone too.
describe('on an iPhone', () => {
  const PAGE = 874;
  const KEYBOARD = 396;
  const LEFT = PAGE - KEYBOARD;

  type PhoneEvent = 'vv-resize' | 'vv-scroll' | 'win-scroll' | 'focusout';

  let moved = 0;

  beforeEach(() => {
    vi.stubGlobal('outerHeight', PAGE);
    vi.stubGlobal(
      'navigator',
      Object.create(navigator, {
        maxTouchPoints: { value: 5 },
        platform: { value: 'iPhone' },
        vendor: { value: 'Apple Computer, Inc.' },
      }),
    );
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      PAGE,
    );
    setPhone(PAGE, 0);
  });

  afterEach(() => {
    moved = 0;
  });

  /** The keyboard leaves `height`, and iOS has moved the page up by `by`. */
  function setPhone(height: number, by: number) {
    // Rects and `scrollY` have whole numbers.
    moved = Math.round(by);
    Object.assign(viewport, { height, offsetTop: by, pageTop: by });
    vi.stubGlobal('scrollY', moved);
    // It ends where the document ends.
    vi.stubGlobal('innerHeight', Math.min(PAGE, PAGE - moved));
  }

  function hear(event: PhoneEvent) {
    act(() => {
      if (event === 'focusout') {
        (document.activeElement as HTMLElement).blur();
      } else if (event === 'win-scroll') {
        window.dispatchEvent(new Event('scroll'));
      } else {
        viewport.dispatchEvent(new Event(event.replace('vv-', '')));
      }
    });
  }

  /** Rects count from what the user sees, so they move with the page. */
  function placeOnPhone(stack: HTMLElement, ownTop = 0) {
    vi.spyOn(stack, 'getBoundingClientRect').mockImplementation(() => {
      const fit = fitOf(stack);
      const top = ownTop + parseFloat(fit?.shift ?? '0') - moved;
      const height = parseFloat(fit?.height ?? `${PAGE - ownTop}`);
      return new DOMRect(0, top, 402, height);
    });
  }

  function renderOnPhone() {
    render(renderStack());
    const stack = screen.getByTestId('stack');
    placeOnPhone(stack);
    act(() => screen.getByRole('textbox').focus());

    return stack;
  }

  /** Where the user sees it. */
  const seenAt = (stack: HTMLElement) => {
    const { top, bottom } = stack.getBoundingClientRect();
    // Not -0.
    return [Math.round(top) + 0, Math.round(bottom)];
  };

  test('fills what is over the keyboard when the page moves at once', () => {
    const stack = renderOnPhone();

    setPhone(LEFT, KEYBOARD);

    expect(seenAt(stack)).toEqual([-KEYBOARD, LEFT]);

    for (const event of ['vv-resize', 'win-scroll', 'vv-scroll'] as const) {
      hear(event);

      expect(seenAt(stack)).toEqual([0, LEFT]);
    }

    // Closed with the button over the keyboard, so focus stays.
    setPhone(PAGE, 0);

    for (const event of ['vv-resize', 'win-scroll', 'vv-scroll'] as const) {
      hear(event);

      expect(fitOf(stack)).toBeNull();
      expect(seenAt(stack)).toEqual([0, PAGE]);
    }
  });

  test('fills what is over the keyboard when the page moves a bit later', () => {
    const stack = renderOnPhone();

    setPhone(LEFT, 0);
    hear('vv-resize');

    expect(seenAt(stack)).toEqual([0, LEFT]);

    setPhone(LEFT, KEYBOARD);
    hear('win-scroll');
    hear('vv-scroll');

    expect(seenAt(stack)).toEqual([0, LEFT]);
    // The field was shown when the keyboard opened.
    expect(scrollIntoView).toHaveBeenCalledOnce();

    // Closed by a tap next to the field.
    hear('focusout');

    expect(seenAt(stack)).toEqual([0, LEFT]);

    setPhone(PAGE, 0);
    hear('vv-resize');

    expect(fitOf(stack)).toBeNull();
    expect(seenAt(stack)).toEqual([0, PAGE]);
  });

  test('follows when the user moves the page', () => {
    const stack = renderOnPhone();
    setPhone(LEFT, KEYBOARD);
    hear('vv-resize');

    for (const by of [250.33, 0, 396]) {
      setPhone(LEFT, by);
      hear('vv-scroll');

      expect(seenAt(stack)).toEqual([0, LEFT]);
    }
  });

  test('scrolls the field out from under a bar when the page has moved', () => {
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
                <footer style={{ position: 'sticky' }}>Tools</footer>
              </>
            ),
          },
        ]}
        onBack={vi.fn()}
      />,
    );
    placeOnPhone(screen.getByTestId('stack'));
    const reply = screen.getByRole('textbox');
    const bar = screen.getByText('Tools');
    vi.spyOn(bar, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, LEFT - 28, 402, 28),
    );
    document.elementFromPoint = () => bar;
    const margins: string[] = [];
    scrollIntoView.mockImplementation(() =>
      margins.push(reply.style.scrollMarginBottom),
    );
    act(() => reply.focus());

    setPhone(LEFT, KEYBOARD);
    hear('vv-resize');

    // The bar, and 4 for the focus ring.
    expect(margins).toEqual(['', '32px']);

    scrollIntoView.mockReset();
  });

  describe('the page stays still for a focus', () => {
    /**
     * What WebKit tells iOS about the focus in a field, each time true when iOS
     * must not move the page. It tells:
     * - about a new focus, between the `focus` and `focusin` events,
     * - when a tap puts the cursor in the field, between `focusin` and `mouseup`,
     * - about `focus()` on a field that has focus already.
     * iOS uses the last of them, and before WebKit 7625 the first.
     */
    function listenAsIos() {
      const heard: boolean[] = [];
      let own = false;
      let isTap = false;
      const { focus } = HTMLElement.prototype;
      vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
        this: HTMLElement,
        options,
      ) {
        const isStill = options?.preventScroll === true;
        if (this.matches(':focus')) {
          heard.push(isStill);
          return;
        }

        own = isStill;
        focus.call(this, options);
        own = false;
      });

      const listeners = [
        ['mousedown', true, () => (isTap = true)],
        ['focusin', true, () => heard.push(own)],
        ['focusin', false, () => isTap && heard.push(false)],
        ['mouseup', false, () => (isTap = false)],
      ] as const;
      listeners.forEach(([name, capture, listener]) =>
        window.addEventListener(name, listener, capture),
      );
      onTestFinished(() =>
        listeners.forEach(([name, capture, listener]) =>
          window.removeEventListener(name, listener, capture),
        ),
      );

      return heard;
    }

    const renderForm = (content: ReactNode) =>
      render(
        <MobileNavigationStack
          avoidKeyboard
          views={[{ key: 'form', content }]}
          onBack={vi.fn()}
        />,
      );

    const renderSheet = () =>
      render(
        <Modal title="New" placement="bottom" isOpen onDismiss={vi.fn()}>
          <input aria-label="Task" />
        </Modal>,
      );

    const renderInStack = () => renderForm(<input aria-label="Task" />);

    const tap = (field: HTMLElement) => userEvent.click(field);

    const focusFromCode = (field: HTMLElement) =>
      act(async () => field.focus());

    test.each([
      ['a tap', 'a stack', 'last', tap, renderInStack],
      ['a tap', 'a stack', 'first', tap, renderInStack],
      ['a tap', 'a sheet', 'last', tap, renderSheet],
      ['a tap', 'a sheet', 'first', tap, renderSheet],
      ['code', 'a stack', 'last', focusFromCode, renderInStack],
      ['code', 'a sheet', 'last', focusFromCode, renderSheet],
    ])(
      'from %s in %s, when iOS uses the %s',
      async (_from, _place, used, giveFocus, renderIt) => {
        renderIt();
        const field = await screen.findByLabelText('Task');
        const heard = listenAsIos();

        await giveFocus(field);

        expect(field).toHaveFocus();
        expect(heard.at(used === 'last' ? -1 : 0)).toBe(true);
      },
    );

    test('from a tap on the label', async () => {
      renderForm(
        <>
          <label htmlFor="task">Task</label>
          <input id="task" />
        </>,
      );
      const heard = listenAsIos();

      await userEvent.click(screen.getByText('Task'));

      expect(screen.getByRole('textbox')).toHaveFocus();
      expect(heard.at(-1)).toBe(true);
    });

    test('when a click handler of the app gives the field focus again', async () => {
      renderForm(<input onClick={(event) => event.currentTarget.focus()} />);
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('textbox'));

      expect(heard.at(-1)).toBe(true);
    });

    test('when a handler of the app stops the click', async () => {
      renderForm(<input onClick={(event) => event.stopPropagation()} />);
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('textbox'));

      expect(heard.at(-1)).toBe(true);
    });

    test('but not for a click in a field outside of the stack', async () => {
      render(
        <>
          <input aria-label="Outside" />
          {renderStack()}
        </>,
      );
      const heard = listenAsIos();

      await userEvent.click(screen.getByLabelText('Outside'));

      expect(heard).not.toContain(true);
    });

    test('with autoFocus, before the stack listens', () => {
      const heard = listenAsIos();

      renderForm(<input autoFocus />);

      expect(heard.at(-1)).toBe(true);
    });

    test('in a field where all text can be edited', async () => {
      renderForm(
        <div contentEditable suppressContentEditableWarning>
          <b>Bold</b>
        </div>,
      );
      const heard = listenAsIos();

      await userEvent.click(screen.getByText('Bold'));

      expect(heard.at(-1)).toBe(true);
    });

    test('and the app hears one focus and one click, and the cursor stays', async () => {
      const onFocus = vi.fn();
      const onClick = vi.fn();
      renderForm(
        <textarea defaultValue="one two" onFocus={onFocus} onClick={onClick} />,
      );
      const field = screen.getByRole<HTMLTextAreaElement>('textbox');

      await userEvent.pointer({
        target: field,
        offset: 3,
        keys: '[MouseLeft]',
      });

      expect(field.selectionStart).toBe(3);
      expect(field.selectionEnd).toBe(3);
      expect(onFocus).toHaveBeenCalledOnce();
      expect(onClick).toHaveBeenCalledOnce();
    });

    test.each([
      ['a checkbox', <input key="a" aria-label="Task" type="checkbox" />],
      ['a date', <input key="a" aria-label="Task" type="date" />],
      [
        'a date and time',
        <input key="a" aria-label="Task" type="datetime-local" />,
      ],
      ['a month', <input key="a" aria-label="Task" type="month" />],
      ['a week', <input key="a" aria-label="Task" type="week" />],
      ['a time', <input key="a" aria-label="Task" type="time" />],
      ['a select', <select key="a" aria-label="Task" />],
      [
        'a field that is only read',
        <input key="a" aria-label="Task" readOnly />,
      ],
    ])('but %s is left alone, as it has no keyboard', async (_name, field) => {
      renderForm(field);
      const heard = listenAsIos();

      await userEvent.click(screen.getByLabelText('Task'));

      expect(screen.getByLabelText('Task')).toHaveFocus();
      expect(heard).not.toContain(true);
    });

    // The user can have put the keyboard away, and iOS would open it again.
    test('but not for a tap beside the field that has focus', async () => {
      renderForm(
        <>
          <input />
          <button type="button" onMouseDown={(e) => e.preventDefault()}>
            Send
          </button>
        </>,
      );
      act(() => screen.getByRole('textbox').focus());
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('button', { name: 'Send' }));

      expect(screen.getByRole('textbox')).toHaveFocus();
      expect(heard).toEqual([]);
    });

    test.each([
      ['on a computer', { maxTouchPoints: { value: 0 } }],
      ['on Android', { vendor: { value: 'Google Inc.' } }],
    ])('but not %s', async (_name, device) => {
      vi.stubGlobal('navigator', Object.create(navigator, device));
      renderInStack();
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('textbox'));

      expect(heard).not.toContain(true);
    });

    test('but not without avoidKeyboard', async () => {
      const { rerender } = render(renderStack());
      rerender(renderStack(false));
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('textbox'));

      expect(heard).not.toContain(true);
    });

    test('but not with pinch zoom, when only iOS can show the field', async () => {
      renderInStack();
      Object.assign(viewport, { scale: 2 });
      const heard = listenAsIos();

      await userEvent.click(screen.getByRole('textbox'));

      expect(heard).not.toContain(true);
    });

    test('but not in a sheet that is closing', () => {
      function Sheet({ open }: { open: boolean }) {
        const { ref } = useKeyboardInset(true, open);
        return (
          <div ref={ref}>
            <input />
          </div>
        );
      }

      const { rerender } = render(<Sheet open />);

      rerender(<Sheet open={false} />);

      const heard = listenAsIos();

      act(() => screen.getByRole('textbox').focus());

      expect(heard).toEqual([false]);
    });

    // The stack does not scroll to it, so iOS must show it.
    test('but not for a field inside a web component', () => {
      renderForm(<div data-testid="host" />);
      const field = document.createElement('input');
      screen.getByTestId('host').attachShadow({ mode: 'open' }).append(field);
      const heard = listenAsIos();

      act(() => field.focus());

      expect(heard).toEqual([false]);
    });

    test('but not in an iframe, where we can not see the keyboard', () => {
      const frame = document.body.appendChild(document.createElement('iframe'));
      onTestFinished(() => frame.remove());
      Object.assign(frame.contentWindow!, { visualViewport: viewport });
      render(renderStack(), { container: frame.contentDocument!.body });
      const field = frame.contentDocument!.querySelector('input')!;
      field.focus();
      const focus = vi.spyOn(field, 'focus');

      fireEvent.mouseUp(field);

      expect(focus).not.toHaveBeenCalled();
    });

    test('but not when all of the app is in a shadow root', async () => {
      const host = document.body.appendChild(document.createElement('div'));
      onTestFinished(() => host.remove());
      const container = document.createElement('div');
      host.attachShadow({ mode: 'open' }).append(container);
      render(renderStack(), { container });
      const heard = listenAsIos();

      await userEvent.click(container.querySelector('input')!);

      expect(heard).not.toContain(true);
    });

    test('and focus stays where a listener of the app put it', () => {
      render(
        <>
          <button type="button">Other</button>
          {renderStack()}
        </>,
      );
      const other = screen.getByRole('button', { name: 'Other' });
      const moveAway = () => other.focus();
      document.addEventListener('focus', moveAway, {
        capture: true,
        once: true,
      });

      act(() => screen.getByRole('textbox').focus());

      expect(other).toHaveFocus();
    });
  });

  describe('a drag', () => {
    const touch = (
      element: Element,
      type: 'touchstart' | 'touchmove',
      x: number,
      y: number,
      { fingers = 1, cancelable = true, after = 0 } = {},
    ) => {
      const point = { identifier: 7, clientX: x, clientY: y };
      const event = Object.assign(
        new Event(type, { bubbles: true, cancelable, composed: true }),
        { touches: Array(fingers).fill(point), changedTouches: [point] },
      );
      Object.defineProperty(event, 'timeStamp', { value: 1000 + after });
      element.dispatchEvent(event);

      return event.defaultPrevented;
    };

    /** True when the page stays where it is. */
    const drag = (
      element: Element,
      x: number,
      y: number,
      options?: Parameters<typeof touch>[4],
    ) => {
      touch(element, 'touchstart', 200, 300, options);

      return touch(element, 'touchmove', 200 + x, 300 + y, options);
    };

    /** A list of 500 that shows 200. */
    function addList(scrollTop: number, style?: Partial<CSSStyleDeclaration>) {
      const list = document.createElement('div');
      Object.assign(list.style, { overflowY: 'auto' }, style);
      vi.spyOn(list, 'scrollHeight', 'get').mockReturnValue(500);
      vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(200);
      list.scrollTop = scrollTop;
      screen.getByRole('textbox').after(list);

      return list.appendChild(document.createElement('p'));
    }

    /** With the keyboard open, and the page moved up by `by`. */
    function renderWithKeyboard(by = KEYBOARD) {
      const stack = renderOnPhone();
      setPhone(LEFT, by);
      hear('vv-resize');

      return stack;
    }

    test('leaves the page before the keyboard opens', () => {
      const stack = renderOnPhone();

      const isHeld = drag(stack, 0, 20);

      expect(isHeld).toBe(false);
    });

    test('stops listening when the keyboard closes', () => {
      const stack = renderWithKeyboard();
      // With such a listener the browser waits for the page before it scrolls.
      const remove = vi.spyOn(stack, 'removeEventListener');

      setPhone(PAGE, 0);
      hear('vv-resize');

      expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));
    });

    test.each([
      ['down, and the page can go up', 0, 20, KEYBOARD, true],
      ['up, and the page bounces at its end', 0, -20, KEYBOARD, true],
      ['up, and the page can go down', 0, -20, 100, true],
      ['down, and the page bounces at its top', 0, 20, 0, true],
      ['sideways, like the swipe back', 20, 5, KEYBOARD, false],
    ])('%s', (_name, x, y, by, expected) => {
      const stack = renderWithKeyboard(by);

      const isHeld = drag(stack, x, y);

      expect(isHeld).toBe(expected);
    });

    const reversed = { display: 'flex', flexDirection: 'column-reverse' };
    const wrapped = { display: 'flex', flexFlow: 'row wrap-reverse' };
    const flipped = { transform: 'scaleY(-1)' };
    const shifted = { transform: 'matrix(1, 0, 0, 1, 0, 10)' };
    const contained = { overscrollBehaviorY: 'contain' };
    const atEnd = { display: 'flex', justifyContent: 'flex-end' };
    const gridAtEnd = { display: 'grid', alignContent: 'end' };
    const centered = { display: 'grid', alignContent: 'center' };

    test.each([
      ['down in a list that can scroll', 100, 20, {}, false],
      ['down in a list at its top', 0, 20, {}, true],
      ['up in a list that can scroll', 100, -20, {}, false],
      ['up in a list at its end', 300, -20, {}, true],
      ['down in a reversed list at its end', 0, 20, reversed, false],
      ['down in a reversed list at its top', -300, 20, reversed, true],
      ['up in a reversed list at its top', -300, -20, reversed, false],
      ['up in a reversed list at its end', 0, -20, reversed, true],
      ['down in a wrapped list at its end', 0, 20, wrapped, false],
      ['down in a wrapped list at its top', -300, 20, wrapped, true],
      ['down in a flipped list at its end', 0, 20, flipped, false],
      ['down in a list held at its end', 0, 20, atEnd, false],
      ['down in a list held at its end, further up', -100, 20, atEnd, false],
      ['down in a grid held at its end', 0, 20, gridAtEnd, false],
      ['down in a list in the middle', 0, 20, centered, false],
      ['down in a list that is only moved', 0, 20, shifted, true],
      ['down in a contained list that can scroll', 100, 20, contained, false],
      ['down in a contained list at its top', 0, 20, contained, true],
      ['up in a contained list at its top', 0, -20, contained, false],
      ['up in a contained list at its end', 300, -20, contained, true],
      ['a still finger on a list at its top', 0, 0, {}, false],
      ['a still finger on a list at its end', 300, 0, {}, false],
      ['a finger that rolls down on a list at its top', 0, 0.4, {}, false],
      ['a finger that rolls up on a list at its end', 300, -0.4, {}, false],
      ['a short move down in a list at its top', 0, 1, {}, true],
      ['a short move up in a list at its end', 300, -1, {}, true],
      ['down in a list that is cut', 100, 20, { overflowY: 'hidden' }, true],
    ])('%s', (_name, scrollTop, y, style, expected) => {
      // The page can move both ways.
      renderWithKeyboard(100);
      const item = addList(scrollTop, style);

      const isHeld = drag(item, 0, y);

      expect(isHeld).toBe(expected);
    });

    // WebKit reads the answer to the first move, and that can be very short.
    test.each([
      ['still', 0, 0, true],
      ['short, a bit to the side', 0.6, 0.3, true],
      ['short, as much to the side as down', 0.5, 0.5, true],
      ['longer, to the side', 4, 1, false],
    ])('a first move that is %s', (_name, x, y, expected) => {
      const stack = renderWithKeyboard();

      const isHeld = drag(stack, x, y);

      expect(isHeld).toBe(expected);
    });

    test.each([
      ['a list that scrolls to the side', 'div', { overflowX: 'auto' }, 500],
      ['a long text in a field', 'input', {}, 500],
      ['a slider', 'input type="range"', {}, 200],
      ['a video', 'video', {}, 200],
    ] as const)(
      'leaves a small move to the side on %s',
      (_name, tag, style, width) => {
        renderWithKeyboard();
        const template = document.createElement('template');
        template.innerHTML = `<${tag}>`;
        const element = template.content.firstElementChild as HTMLElement;
        Object.assign(element.style, style);
        vi.spyOn(element, 'scrollWidth', 'get').mockReturnValue(width);
        vi.spyOn(element, 'clientWidth', 'get').mockReturnValue(200);
        screen.getByRole('textbox').after(element);

        const isHeld = drag(element, 1, 0);

        expect(isHeld).toBe(false);
      },
    );

    test.each([
      ['left', () => 5],
      ['right', () => window.innerWidth - 5],
    ])('leaves the swipe back of Safari from the %s', (_name, getX) => {
      const stack = renderWithKeyboard();
      const x = getX();
      touch(stack, 'touchstart', x, 300);

      const isHeld = touch(stack, 'touchmove', x + 1, 300);

      expect(isHeld).toBe(false);
    });

    test.each([
      ['down, and then up', 0, 20, 290, true],
      ['sideways, and then down', 20, 0, 340, false],
      ['still, and then down', 0, 0, 320, true],
    ])('is decided by the first move: %s', (_name, x, y, next, expected) => {
      const stack = renderWithKeyboard();
      drag(stack, x, y);

      const isHeld = touch(stack, 'touchmove', 200, next);

      expect(isHeld).toBe(expected);
    });

    test('holds the page in a short list, which does not scroll', () => {
      renderWithKeyboard();
      const item = addList(0, contained);
      vi.spyOn(item.parentElement!, 'scrollHeight', 'get').mockReturnValue(200);

      const isHeld = drag(item, 0, 20);

      expect(isHeld).toBe(true);
    });

    test('leaves a flipped element around a list', () => {
      renderWithKeyboard();
      const item = addList(0);
      const wrapper = document.createElement('div');
      wrapper.style.transform = 'scaleY(-1)';
      item.parentElement!.replaceWith(wrapper);
      wrapper.append(item.parentElement!);

      const isHeld = drag(item, 0, 20);

      expect(isHeld).toBe(false);
    });

    test.each([
      ['closed', false],
      // Nothing in it scrolls, and that can be seen.
      ['open', true],
    ] as const)('in a web component that is %s', (mode, expected) => {
      renderWithKeyboard();
      const host = document.createElement('message-list');
      screen.getByRole('textbox').after(host);
      host.attachShadow({ mode });

      // Also what a touch inside a closed one looks like from here.
      const isHeld = drag(host, 0, 20);

      expect(isHeld).toBe(expected);
    });

    test('leaves a page that is zoomed', () => {
      const stack = renderWithKeyboard();
      Object.assign(viewport, { scale: 2 });

      const isHeld = drag(stack, 0, 20);

      expect(isHeld).toBe(false);
    });

    test('leaves two fingers, which can zoom', () => {
      const stack = renderWithKeyboard();

      const isHeld = drag(stack, 0, 20, { fingers: 2 });

      expect(isHeld).toBe(false);
    });

    test('lets go when a second finger lands outside of the stack', () => {
      const stack = renderWithKeyboard();
      drag(stack, 0, 20);

      // No touchstart is heard for it.
      const isHeld = touch(stack, 'touchmove', 200, 330, { fingers: 2 });

      expect(isHeld).toBe(false);
    });

    test('holds the page again for the next finger after a zoom', () => {
      const stack = renderWithKeyboard();
      drag(stack, 0, 20);
      touch(stack, 'touchmove', 200, 330, { fingers: 2 });

      const isHeld = drag(stack, 0, 20);

      expect(isHeld).toBe(true);
    });

    test('does not stop a scroll that has started', () => {
      const stack = renderWithKeyboard();
      const prevent = vi.spyOn(Event.prototype, 'preventDefault');

      drag(stack, 0, 20, { cancelable: false });

      // Chrome warns in the console when it is too late.
      expect(prevent).not.toHaveBeenCalled();
    });

    test.each([
      ['a quick drag', 100, true],
      ['a long press, which moves the cursor', 500, false],
    ])('in the field: %s', (_name, after, expected) => {
      renderWithKeyboard();
      const field = screen.getByRole('textbox');
      touch(field, 'touchstart', 200, 300);

      const isHeld = touch(field, 'touchmove', 200, 320, { after });

      expect(isHeld).toBe(expected);
    });

    describe('in a popup that stays over the keyboard', () => {
      const palette = (isOpen = true) => (
        <CommandPalette
          isOpen={isOpen}
          onDismiss={vi.fn()}
          items={[{ id: 'home', label: 'Home' }]}
        />
      );

      function openKeyboard() {
        setPhone(LEFT, KEYBOARD);
        hear('vv-resize');
      }

      async function renderPalette() {
        const { rerender } = render(palette());
        const field = await screen.findByRole('combobox');

        return { field, rerender };
      }

      test.each([
        ['down, and the page can go up', 20, KEYBOARD],
        ['up, and the page can go down', -20, 100],
      ])('CommandPalette: %s', async (_name, y, by) => {
        const { field } = await renderPalette();
        setPhone(LEFT, by);
        hear('vv-resize');

        const isHeld = drag(field, 0, y);

        expect(isHeld).toBe(true);
      });

      test('CommandPalette with no results', async () => {
        render(<CommandPalette isOpen onDismiss={vi.fn()} items={[]} />);
        const empty = await screen.findByText('No results');
        openKeyboard();

        const isHeld = drag(empty, 0, 20);

        expect(isHeld).toBe(true);
      });

      // The list has `overscroll-behavior: contain`.
      test.each([
        ['down at its top', 0, 20, true],
        ['up at its top', 0, -20, false],
        ['down further in', 100, 20, false],
        ['up at its end', 300, -20, true],
      ])(
        'CommandPalette with a long list: %s',
        async (_name, scrollTop, y, expected) => {
          await renderPalette();
          const list = screen.getByRole('listbox');
          list.style.overflowY = 'auto';
          list.style.overscrollBehaviorY = 'contain';
          vi.spyOn(list, 'scrollHeight', 'get').mockReturnValue(500);
          vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(200);
          list.scrollTop = scrollTop;
          openKeyboard();

          const isHeld = drag(screen.getByRole('option'), 0, y);

          expect(isHeld).toBe(expected);
        },
      );

      test.each(['bottom', 'left', 'right'] as const)(
        'Modal at the %s',
        async (placement) => {
          render(
            <Modal
              isOpen
              onDismiss={vi.fn()}
              title="Edit"
              placement={placement}
            >
              <p>Name</p>
            </Modal>,
          );
          const content = await screen.findByText('Name');
          openKeyboard();

          // Up is never a swipe to close.
          const isHeld = drag(content, 0, -20);

          expect(isHeld).toBe(true);
        },
      );

      test('the sheet of a Picker', async () => {
        render(
          <Picker
            aria-label="City"
            sheet
            options={[{ value: 'oslo', label: 'Oslo' }]}
          />,
        );
        await userEvent.click(screen.getByRole('combobox'));
        const option = await screen.findByRole('option', { name: 'Oslo' });
        openKeyboard();

        const isHeld = drag(option, 0, -20);

        expect(isHeld).toBe(true);
      });

      test('leaves the page before the keyboard opens', async () => {
        const { field } = await renderPalette();

        const isHeld = drag(field, 0, 20);

        expect(isHeld).toBe(false);
      });

      test('lets go when the keyboard closes', async () => {
        const { field } = await renderPalette();
        openKeyboard();
        setPhone(PAGE, 0);
        hear('vv-resize');

        const isHeld = drag(field, 0, 20);

        expect(isHeld).toBe(false);
      });

      test('holds again when the keyboard opens again', async () => {
        const { field } = await renderPalette();
        openKeyboard();
        setPhone(PAGE, 0);
        hear('vv-resize');
        openKeyboard();

        const isHeld = drag(field, 0, 20);

        expect(isHeld).toBe(true);
      });

      test('lets go when it closes with the keyboard open', async () => {
        const { field, rerender } = await renderPalette();
        openKeyboard();
        const dialog = screen.getByRole('dialog');
        const remove = vi.spyOn(dialog, 'removeEventListener');

        rerender(palette(false));

        expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));
        expect(drag(field, 0, 20)).toBe(false);
      });
    });
  });
});
