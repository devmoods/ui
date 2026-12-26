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
});

afterEach(() => {
  // Later tests must not start with an open keyboard.
  setViewport({ height: 768, offsetTop: 0, scale: 1 });
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  scrollIntoView.mockClear();
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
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

/** The stack, as if it was laid out at this place without a keyboard. */
function placeStack(
  stack: HTMLElement,
  place: { top: number; height: number },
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
    return new DOMRect(0, place.top + shift, 390, height);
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
