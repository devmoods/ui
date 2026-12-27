import { act, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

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
  // Later tests must not start with an open keyboard.
  setViewport({ height: 768, offsetTop: 0, scale: 1 });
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

  test('knows the full height when the phone is turned with the keyboard open', () => {
    const { result } = renderHook(() => useKeyboard());
    focusField();
    setPage(468, 468);
    setViewport({ height: 468 });

    vi.stubGlobal('innerWidth', 768);
    vi.stubGlobal('outerHeight', 402);
    setPage(180, 180);
    setViewport({ height: 180 });

    expect(result.current).toEqual({ open: true, height: 222 });

    // The guess was too high, as there are bars now.
    setPage(382, 382);
    setViewport({ height: 382 });
    setPage(180, 180);
    setViewport({ height: 180 });

    expect(result.current).toEqual({ open: true, height: 202 });

    // An app or a window that is really lower.
    vi.stubGlobal('outerHeight', 180);
    setViewport({ height: 180 });

    expect(result.current.open).toBe(false);
  });
});

test('measures a turned phone with bars, and does not guess', () => {
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, { maxTouchPoints: { value: 5 } }),
  );
  const { result } = renderHook(() => useKeyboard());
  const turn = (width: number, outerHeight: number, height: number) => {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('outerHeight', outerHeight);
    vi.stubGlobal('innerHeight', height);
    setViewport({ height });
  };

  // It fills the screen, and then there are bars.
  turn(812, 375, 375);
  turn(375, 812, 635);
  const field = document.body.appendChild(document.createElement('input'));
  act(() => field.focus());
  setViewport({ height: 335 });

  expect(result.current).toEqual({ open: true, height: 300 });

  // The page gets lower, and is turned while the keyboard is open.
  vi.stubGlobal('innerHeight', 335);
  setViewport({ height: 335 });
  turn(812, 500, 170);

  // 500 without the 177 of the bars.
  expect(result.current).toEqual({ open: true, height: 153 });

  field.remove();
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
