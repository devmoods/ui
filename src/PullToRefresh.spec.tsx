import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { HapticsProvider } from './haptics';
import { Popover } from './Popover';
import { PullToRefresh } from './PullToRefresh';

function List(props: Partial<Parameters<typeof PullToRefresh>[0]>) {
  return (
    <PullToRefresh data-testid="root" onRefresh={() => {}} {...props}>
      <div data-testid="scroller" style={{ overflow: 'auto' }}>
        <a href="#item">Item</a>
      </div>
    </PullToRefresh>
  );
}

const touch = (x: number, y: number) => ({
  touches: [{ clientX: x, clientY: y }],
});

// Returns false when a move was stopped with preventDefault.
function pull(element: Element, distances: number[], end = 'touchEnd') {
  fireEvent.touchStart(element, touch(100, 100));
  const results = distances.map((distance) =>
    fireEvent.touchMove(element, touch(100, 100 + distance)),
  );
  if (end === 'touchEnd') {
    fireEvent.touchEnd(element, { touches: [] });
  } else {
    fireEvent.touchCancel(element, { touches: [] });
  }
  return results;
}

const indicator = () =>
  screen.getByTestId('root').querySelector('[aria-hidden]') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  navigator.vibrate = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  window.scrollY = 0;
});

test('pulling down far enough and letting go refreshes', async () => {
  let resolve!: () => void;
  const onRefresh = vi.fn(() => new Promise<void>((done) => (resolve = done)));
  render(<List onRefresh={onRefresh} />);

  const results = pull(screen.getByText('Item'), [5, 30, 60, 95]);

  // Only take the gesture once the finger has moved far enough.
  expect(results).toEqual([true, false, false, false]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(navigator.vibrate).toHaveBeenCalledTimes(1);

  const root = screen.getByTestId('root');

  expect(root).toHaveAttribute('aria-busy', 'true');
  expect(indicator().className).toMatch(/refreshing/);
  expect(indicator()).not.toHaveAttribute('data-pulling');

  // A new pull while refreshing does nothing, but the browser still does
  // not take it and reload the page.
  expect(pull(screen.getByText('Item'), [20, 95])).toEqual([false, false]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(indicator()).not.toHaveAttribute('data-pulling');

  // The spinner stays until the promise is done.
  await act(() => vi.advanceTimersByTimeAsync(1000));

  expect(root).toHaveAttribute('aria-busy', 'true');

  await act(async () => resolve());

  expect(root).not.toHaveAttribute('aria-busy');
  expect(indicator().className).not.toMatch(/refreshing/);
});

// Like a promise from an iframe, which is not `instanceof Promise`.
test.each(['resolves', 'rejects'])(
  'stays busy while a promise from another window runs, until it %s',
  async (outcome) => {
    let settle = () => {};
    const thenable = {
      then(onResolve: () => void, onReject: (error: Error) => void) {
        settle = () =>
          outcome === 'resolves' ? onResolve() : onReject(new Error('No'));
      },
    };
    render(<List onRefresh={() => thenable} />);

    pull(screen.getByText('Item'), [5, 30, 60, 95]);
    const root = screen.getByTestId('root');
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(root).toHaveAttribute('aria-busy', 'true');

    await act(async () => settle());

    expect(root).not.toHaveAttribute('aria-busy');
  },
);

test('the indicator follows the finger', () => {
  render(<List />);
  const item = screen.getByText('Item');

  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, touch(100, 145));

  expect(indicator()).toHaveAttribute('data-pulling');
  expect(indicator().style.getPropertyValue('--pull')).toBe('0.5');

  // Pulling back up past the start does not go below 0.
  fireEvent.touchMove(item, touch(100, 80));

  expect(indicator().style.getPropertyValue('--pull')).toBe('0');

  fireEvent.touchEnd(item, { touches: [] });

  expect(indicator()).not.toHaveAttribute('data-pulling');
  expect(indicator().style.getPropertyValue('--pull')).toBe('');
});

// The CSS has the transitions on `data-animates` only.
test('the indicator does not animate before the first pull', () => {
  render(<List />);

  expect(indicator()).not.toHaveAttribute('data-animates');

  pull(screen.getByText('Item'), [20, 60]);

  // It goes back with a transition, also after a short pull.
  expect(indicator()).toHaveAttribute('data-animates');
});

test('a short pull does not refresh', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);

  pull(screen.getByText('Item'), [20, 60]);

  expect(onRefresh).not.toHaveBeenCalled();
  expect(navigator.vibrate).not.toHaveBeenCalled();
});

test('pulling back up before letting go does not refresh', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);

  pull(screen.getByText('Item'), [20, 95, 100, 40]);

  expect(onRefresh).not.toHaveBeenCalled();
  // One tick for reaching the limit, not one for each move past it.
  expect(navigator.vibrate).toHaveBeenCalledTimes(1);
});

test('a cancelled touch does not refresh', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);

  pull(screen.getByText('Item'), [20, 95], 'touchCancel');

  expect(onRefresh).not.toHaveBeenCalled();
  expect(indicator()).not.toHaveAttribute('data-pulling');
});

test('a second finger stops the pull', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, touch(100, 200));
  fireEvent.touchMove(item, {
    touches: [
      { clientX: 100, clientY: 200 },
      { clientX: 200, clientY: 200 },
    ],
  });
  fireEvent.touchEnd(item, { touches: [] });

  expect(onRefresh).not.toHaveBeenCalled();
  expect(indicator()).not.toHaveAttribute('data-pulling');
});

test('a touch with two fingers does not pull', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  fireEvent.touchStart(item, {
    touches: [
      { clientX: 100, clientY: 100 },
      { clientX: 200, clientY: 100 },
    ],
  });
  fireEvent.touchMove(item, touch(100, 200));
  fireEvent.touchEnd(item, { touches: [] });

  expect(onRefresh).not.toHaveBeenCalled();
});

test('moving up or sideways scrolls as normal', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  // Up
  expect(pull(item, [-5, -20, 100])).toEqual([true, true, true]);

  // Sideways
  fireEvent.touchStart(item, touch(100, 100));

  expect(fireEvent.touchMove(item, touch(105, 102))).toBe(true);
  expect(fireEvent.touchMove(item, touch(130, 110))).toBe(true);
  expect(fireEvent.touchMove(item, touch(130, 300))).toBe(true);

  fireEvent.touchEnd(item, { touches: [] });

  expect(onRefresh).not.toHaveBeenCalled();
});

test('does not pull when the page is scrolled down', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);

  window.scrollY = 50;

  expect(pull(screen.getByText('Item'), [20, 100])).toEqual([true, true]);

  expect(onRefresh).not.toHaveBeenCalled();
});

test('does not pull when a scroll area under the finger is scrolled down', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);

  screen.getByTestId('scroller').scrollTop = 50;
  pull(screen.getByText('Item'), [20, 100]);

  expect(onRefresh).not.toHaveBeenCalled();
});

// jsdom has no layout, so give the box a size that can scroll.
function setScrollSize(element: HTMLElement, scroll: number, client: number) {
  Object.defineProperty(element, 'scrollHeight', { value: scroll });
  Object.defineProperty(element, 'clientHeight', { value: client });
}

test('pulls when the scroll area around it is at the top', () => {
  const onRefresh = vi.fn();
  render(
    <div data-testid="outer" style={{ overflowY: 'auto' }}>
      <List onRefresh={onRefresh} />
    </div>,
  );
  setScrollSize(screen.getByTestId('outer'), 1000, 500);

  // The page around the scroll area does not matter.
  window.scrollY = 50;
  pull(screen.getByText('Item'), [20, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test('a box with overflow auto that does not scroll is not the scroll area', () => {
  const onRefresh = vi.fn();
  render(
    <main data-testid="outer" style={{ overflowY: 'auto' }}>
      <List onRefresh={onRefresh} />
    </main>,
  );
  setScrollSize(screen.getByTestId('outer'), 500, 500);

  window.scrollY = 500;

  expect(pull(screen.getByText('Item'), [20, 100])).toEqual([true, true]);
  expect(onRefresh).not.toHaveBeenCalled();
});

test('does not pull when the scroll area around it is scrolled down', () => {
  const onRefresh = vi.fn();
  render(
    <div data-testid="outer" style={{ overflowY: 'auto' }}>
      <List onRefresh={onRefresh} />
    </div>,
  );

  screen.getByTestId('outer').scrollTop = 50;
  pull(screen.getByText('Item'), [20, 100]);

  expect(onRefresh).not.toHaveBeenCalled();
});

describe('blocking scrolls', () => {
  // A touchmove listener that is not passive makes the browser wait for
  // the page before each scroll. It is only there while a pull can start.
  function watchTouchMove(element: Element) {
    const add = vi.spyOn(element, 'addEventListener');
    const remove = vi.spyOn(element, 'removeEventListener');
    const count = (spy: typeof add) =>
      spy.mock.calls.filter(([type]) => type === 'touchmove').length;
    return () => count(add) - count(remove);
  }

  function scroll(target: Node, update: () => void) {
    update();
    fireEvent.scroll(target);
    act(() => {
      vi.advanceTimersByTime(20);
    });
  }

  test('stops while the page is scrolled down, and pulls again at the top', () => {
    const onRefresh = vi.fn();
    render(<List onRefresh={onRefresh} />);
    const listeners = watchTouchMove(screen.getByTestId('root'));

    scroll(document, () => (window.scrollY = 300));

    expect(listeners()).toBe(-1);

    scroll(document, () => (window.scrollY = 0));

    expect(listeners()).toBe(0);
    expect(pull(screen.getByText('Item'), [20, 100])).toEqual([false, false]);
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('stops while the scroll area around it is scrolled down', () => {
    render(
      <div data-testid="outer" style={{ overflowY: 'auto' }}>
        <List />
      </div>,
    );
    const outer = screen.getByTestId('outer');
    setScrollSize(outer, 1000, 500);
    const listeners = watchTouchMove(screen.getByTestId('root'));

    // The page around the scroll area does not matter.
    scroll(document, () => (window.scrollY = 300));

    expect(listeners()).toBe(0);

    scroll(outer, () => (outer.scrollTop = 50));

    expect(listeners()).toBe(-1);
  });

  test('a list scrolled down inside it does not stop it', () => {
    render(<List />);
    const scroller = screen.getByTestId('scroller');
    setScrollSize(scroller, 1000, 500);
    const listeners = watchTouchMove(screen.getByTestId('root'));

    // A pull can still start in another part of the component.
    scroll(scroller, () => (scroller.scrollTop = 50));

    expect(listeners()).toBe(0);
  });

  test('does not start while the page is scrolled down', () => {
    window.scrollY = 300;
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    render(<List />);

    // React listens on its container too. Only count the component's own.
    const root = screen.getByTestId('root');
    const types = add.mock.calls
      .filter((_, i) => add.mock.contexts[i] === root)
      .map(([type]) => type);

    expect(types).toContain('touchstart');
    expect(types).not.toContain('touchmove');

    add.mockRestore();
  });

  test('keeps going during a pull', () => {
    const onRefresh = vi.fn();
    render(<List onRefresh={onRefresh} />);
    const item = screen.getByText('Item');

    fireEvent.touchStart(item, touch(100, 100));
    fireEvent.touchMove(item, touch(100, 130));
    scroll(document, () => (window.scrollY = 10));
    fireEvent.touchMove(item, touch(100, 200));
    fireEvent.touchEnd(item, { touches: [] });

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  test('stops reading scrolls when it is turned off', () => {
    const { rerender } = render(<List />);

    rerender(<List disabled />);
    fireEvent.scroll(document);

    expect(vi.getTimerCount()).toBe(0);
  });
});

test('disabled does not pull', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} disabled />);

  expect(pull(screen.getByText('Item'), [20, 100])).toEqual([true, true]);

  expect(onRefresh).not.toHaveBeenCalled();
});

test('a refresh that does not return a promise spins for a moment', async () => {
  render(<List />);

  pull(screen.getByText('Item'), [20, 100]);
  const root = screen.getByTestId('root');

  expect(root).toHaveAttribute('aria-busy', 'true');

  await act(() => vi.advanceTimersByTimeAsync(500));

  expect(root).not.toHaveAttribute('aria-busy');
});

test('a fast refresh still spins for a moment', async () => {
  render(<List onRefresh={() => Promise.resolve()} />);

  pull(screen.getByText('Item'), [20, 100]);
  const root = screen.getByTestId('root');
  await act(() => vi.advanceTimersByTimeAsync(100));

  expect(root).toHaveAttribute('aria-busy', 'true');

  await act(() => vi.advanceTimersByTimeAsync(400));

  expect(root).not.toHaveAttribute('aria-busy');
});

test('a failed refresh stops the spinner', async () => {
  render(<List onRefresh={() => Promise.reject(new Error('Offline'))} />);

  pull(screen.getByText('Item'), [20, 100]);
  await act(() => vi.advanceTimersByTimeAsync(500));

  expect(screen.getByTestId('root')).not.toHaveAttribute('aria-busy');
});

test('refreshing shows the spinner', () => {
  const onRefresh = vi.fn();
  const { rerender } = render(<List onRefresh={onRefresh} refreshing />);

  const root = screen.getByTestId('root');

  expect(root).toHaveAttribute('aria-busy', 'true');
  expect(indicator().className).toMatch(/refreshing/);
  expect(indicator()).toHaveAttribute('data-animates');

  rerender(<List onRefresh={onRefresh} refreshing={false} />);

  expect(root).not.toHaveAttribute('aria-busy');
  expect(indicator()).toHaveAttribute('data-animates');
});

test('a pull that refreshes does not follow the link', async () => {
  const onClick = vi.fn((e: MouseEvent) => e.preventDefault());
  render(<List />);
  const item = screen.getByText('Item');
  item.addEventListener('click', onClick);

  fireEvent.pointerDown(item);
  await act(async () => pull(item, [20, 100]));
  fireEvent.click(item, { detail: 1 });

  expect(onClick).not.toHaveBeenCalled();
});

test.each([true, false])(
  'an external refresh disarms a completed pull, still refreshing at release: %s',
  (stillRefreshing) => {
    const onRefresh = vi.fn();
    const { rerender } = render(<List onRefresh={onRefresh} />);
    const item = screen.getByText('Item');
    fireEvent.touchStart(item, touch(100, 100));
    fireEvent.touchMove(item, touch(100, 200));

    rerender(<List onRefresh={onRefresh} refreshing />);
    if (!stillRefreshing) {
      rerender(<List onRefresh={onRefresh} refreshing={false} />);

      // The last small move of the same pull must not arm it again.
      expect(fireEvent.touchMove(item, touch(100, 202))).toBe(false);
    }
    fireEvent.touchEnd(item, { touches: [] });

    expect(onRefresh).not.toHaveBeenCalled();
    expect(indicator()).not.toHaveAttribute('data-pulling');

    rerender(<List onRefresh={onRefresh} refreshing={false} />);
    pull(item, [100]);

    expect(onRefresh).toHaveBeenCalledOnce();
  },
);

test('a pull stops when a refresh starts from outside', () => {
  const onRefresh = vi.fn();
  const { rerender } = render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, touch(100, 150));

  expect(indicator()).toHaveAttribute('data-pulling');

  rerender(<List onRefresh={onRefresh} refreshing />);

  expect(fireEvent.touchMove(item, touch(100, 200))).toBe(false);
  expect(indicator()).not.toHaveAttribute('data-pulling');

  fireEvent.touchEnd(item, { touches: [] });

  expect(onRefresh).not.toHaveBeenCalled();
});

test('a pull that ends on a link does not follow it', () => {
  const onClick = vi.fn((e: MouseEvent) => e.preventDefault());
  render(<List />);
  const item = screen.getByText('Item');
  item.addEventListener('click', onClick);

  fireEvent.pointerDown(item);
  pull(item, [20, 50]);
  fireEvent.click(item, { detail: 1 });

  expect(onClick).not.toHaveBeenCalled();

  // The next tap works.
  fireEvent.pointerDown(item);
  fireEvent.click(item, { detail: 1 });

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('a keyboard click after a pull is not stopped', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const onClick = vi.fn();
  render(
    <PullToRefresh onRefresh={() => {}}>
      <button onClick={onClick}>Open</button>
    </PullToRefresh>,
  );
  const button = screen.getByText('Open');
  fireEvent.pointerDown(button);
  pull(button, [20, 40]);

  // The browser sends no click after a moved touch. Then the keyboard:
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  button.focus();
  await user.keyboard('{Enter}');

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('a new touch clears the guard from the last pull', () => {
  const onClick = vi.fn((e: MouseEvent) => e.preventDefault());
  render(<List />);
  const item = screen.getByText('Item');
  item.addEventListener('click', onClick);

  pull(item, [20, 40]);
  // A tap: a touch that does not move, and then a click.
  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchEnd(item, { touches: [] });
  fireEvent.click(item, { detail: 1 });

  expect(onClick).toHaveBeenCalledTimes(1);
});

test('ticks with a switch where vibrate is missing', async () => {
  // @ts-expect-error iOS has no vibrate
  delete navigator.vibrate;
  const onEvent = vi.fn();

  for (const type of ['click', 'input', 'change']) {
    document.addEventListener(type, onEvent);
  }
  render(<List />);

  pull(screen.getByText('Item'), [20, 100]);
  const toggle = document.querySelector<HTMLInputElement>('input[switch]');

  expect(toggle?.checked).toBe(true);

  await act(() => vi.advanceTimersByTimeAsync(500));
  pull(screen.getByText('Item'), [20, 100]);

  expect(toggle?.checked).toBe(false);
  expect(document.querySelectorAll('input[switch]')).toHaveLength(1);

  // The app does not see the switch, for example as a click outside.
  expect(onEvent).not.toHaveBeenCalled();

  for (const type of ['click', 'input', 'change']) {
    document.removeEventListener(type, onEvent);
  }
});

test('does not vibrate before the user has tapped the page', () => {
  Object.defineProperty(navigator, 'userActivation', {
    value: { hasBeenActive: false },
    configurable: true,
  });
  render(<List />);

  pull(screen.getByText('Item'), [20, 100]);

  expect(navigator.vibrate).not.toHaveBeenCalled();

  // @ts-expect-error clean up the stub
  delete navigator.userActivation;
});

test('keeps the user ref, className and style', () => {
  const ref = createRef<HTMLElement>();
  render(
    <PullToRefresh
      as="section"
      ref={ref}
      className="custom"
      style={{ color: 'red' }}
      onRefresh={() => {}}
    >
      Content
    </PullToRefresh>,
  );

  expect(ref.current?.tagName).toBe('SECTION');
  expect(ref.current).toHaveClass('custom');
  expect(ref.current?.style.color).toBe('red');
});

test('does not compete with a scroll the browser has claimed', () => {
  const onRefresh = vi.fn();
  render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, { ...touch(100, 105), cancelable: false });
  fireEvent.touchMove(item, { ...touch(100, 200), cancelable: false });
  fireEvent.touchEnd(item, { touches: [] });

  expect(onRefresh).not.toHaveBeenCalled();
});

test('ticks with the HapticsProvider instead of the web fallback', async () => {
  const haptic = vi.fn();
  const { rerender } = render(
    <HapticsProvider haptic={haptic}>
      <List />
    </HapticsProvider>,
  );

  pull(screen.getByText('Item'), [20, 100]);

  expect(haptic).toHaveBeenCalledExactlyOnceWith('impact');
  expect(navigator.vibrate).not.toHaveBeenCalled();

  // A new handler is used for the next pull.
  const next = vi.fn();
  rerender(
    <HapticsProvider haptic={next}>
      <List />
    </HapticsProvider>,
  );
  await act(() => vi.advanceTimersByTimeAsync(500));
  pull(screen.getByText('Item'), [20, 100]);

  expect(next).toHaveBeenCalledExactlyOnceWith('impact');
  expect(haptic).toHaveBeenCalledTimes(1);
});

test('a haptic handler that throws does not stop the refresh', () => {
  const errors: unknown[] = [];
  const onError = (e: ErrorEvent) => {
    errors.push(e.error);
    e.preventDefault();
  };
  window.addEventListener('error', onError);
  const haptic = vi.fn(() => {
    throw new Error('No native haptics');
  });
  const onRefresh = vi.fn();
  render(
    <HapticsProvider haptic={haptic}>
      <List onRefresh={onRefresh} />
    </HapticsProvider>,
  );

  pull(screen.getByText('Item'), [20, 100, 110]);
  window.removeEventListener('error', onError);

  // One try when the pull got far enough, not one per move after it.
  expect(haptic).toHaveBeenCalledTimes(1);
  expect(errors).toEqual([new Error('No native haptics')]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(indicator()).not.toHaveAttribute('data-pulling');
});

test.each([
  <input key="range" type="range" />,
  <canvas key="canvas" />,
  <div key="slider" role="slider" aria-valuenow={1}>
    <span />
  </div>,
  <div key="handle" style={{ touchAction: 'none' }}>
    <span />
  </div>,
])('leaves a drag on %s alone', (control) => {
  const onRefresh = vi.fn();
  const { container } = render(
    <PullToRefresh onRefresh={onRefresh}>
      <div data-testid="control">{control}</div>
    </PullToRefresh>,
  );
  const element = container.querySelector(
    '[data-testid=control]',
  )!.firstElementChild!;

  expect(pull(element.firstElementChild ?? element, [15, 100])).toEqual([
    true,
    true,
  ]);
  expect(onRefresh).not.toHaveBeenCalled();
});

test.each([
  <dialog key="dialog" open>
    <span />
  </dialog>,
  <div key="popover" popover="manual">
    <span />
  </div>,
  <div key="role-dialog" role="dialog">
    <span />
  </div>,
  <div key="alertdialog" role="alertdialog">
    <span />
  </div>,
])('leaves a pull in %s to it', (popup) => {
  const onRefresh = vi.fn();
  const { container } = render(
    <PullToRefresh onRefresh={onRefresh}>
      <div data-testid="popup">{popup}</div>
    </PullToRefresh>,
  );
  const span = container.querySelector('[data-testid=popup] span')!;

  expect(pull(span, [15, 100])).toEqual([true, true]);
  expect(onRefresh).not.toHaveBeenCalled();
});

test('leaves a pull in a Popover that stays in place in a form to it', () => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <form data-testid="form">
        <Popover open title="Settings" content={<span>Unit</span>}>
          <button type="button">Open</button>
        </Popover>
      </form>
    </PullToRefresh>,
  );
  const popover = screen.getByRole('dialog', { name: 'Settings' });

  pull(within(popover).getByText('Unit'), [15, 100]);

  expect(screen.getByTestId('form')).toContainElement(popover);
  expect(onRefresh).not.toHaveBeenCalled();
});

describe('in a web component', () => {
  function renderShadowDialog(onRefresh: () => void) {
    const { container } = render(
      <PullToRefresh onRefresh={onRefresh}>
        <div data-testid="host">
          <b>Slotted</b>
        </div>
      </PullToRefresh>,
    );
    const host = container.querySelector('[data-testid=host]')!;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<dialog open><slot></slot><span>Item</span></dialog>';
    return { inner: shadow.querySelector('span')!, slotted: host.firstChild! };
  }

  test('leaves a pull in a dialog in its shadow root to it', () => {
    const onRefresh = vi.fn();
    const { inner } = renderShadowDialog(onRefresh);

    expect(pull(inner, [15, 100])).toEqual([true, true]);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  test('leaves a pull on a child shown in a slot of a dialog to it', () => {
    const onRefresh = vi.fn();
    const { slotted } = renderShadowDialog(onRefresh);

    expect(pull(slotted as Element, [15, 100])).toEqual([true, true]);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

test.each(['contain', 'none'] as const)(
  'leaves a pull in a scroll area with overscroll-behavior %s to it',
  (overscrollBehaviorY) => {
    const onRefresh = vi.fn();
    render(
      <PullToRefresh onRefresh={onRefresh}>
        <div style={{ overflowY: 'auto', overscrollBehaviorY }}>
          <span>Grid</span>
        </div>
        <span>Outside</span>
      </PullToRefresh>,
    );

    expect(pull(screen.getByText('Grid'), [15, 100])).toEqual([true, true]);
    expect(onRefresh).not.toHaveBeenCalled();

    // Next to it, with the page at the top too, the pull still refreshes.
    pull(screen.getByText('Outside'), [15, 100]);

    expect(onRefresh).toHaveBeenCalledTimes(1);
  },
);

test('pulls when the PullToRefresh is a contained scroll area itself', () => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh
      onRefresh={onRefresh}
      style={{ overflowY: 'auto', overscrollBehaviorY: 'contain' }}
    >
      <span>Item</span>
    </PullToRefresh>,
  );

  pull(screen.getByText('Item'), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test('a scroll area with overscroll-behavior that does not scroll still pulls', () => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <div style={{ overscrollBehaviorY: 'contain' }}>
        <span>Item</span>
      </div>
    </PullToRefresh>,
  );

  pull(screen.getByText('Item'), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test.each([
  <textarea key="textarea" aria-label="Notes" defaultValue="Draft" />,
  <div key="editor" contentEditable suppressContentEditableWarning>
    <span>Draft</span>
  </div>,
  <div
    key="plaintext"
    contentEditable="plaintext-only"
    suppressContentEditableWarning
  >
    <span>Draft</span>
  </div>,
])('leaves a drag in %s to the editor', (editor) => {
  const onRefresh = vi.fn();
  const { container } = render(
    <PullToRefresh onRefresh={onRefresh}>
      <div data-testid="editor">{editor}</div>
      <span>Outside</span>
    </PullToRefresh>,
  );
  const element = container.querySelector(
    '[data-testid=editor]',
  )!.firstElementChild!;

  expect(pull(element.firstElementChild ?? element, [15, 100])).toEqual([
    true,
    true,
  ]);
  expect(onRefresh).not.toHaveBeenCalled();

  pull(screen.getByText('Outside'), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test.each([
  ['a part of an editor that is not editable', true],
  ['an area with contenteditable false', undefined],
] as const)('pulls on %s', (_, outer) => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <div contentEditable={outer} suppressContentEditableWarning>
        <div contentEditable={false}>
          <span>Item</span>
        </div>
      </div>
    </PullToRefresh>,
  );

  pull(screen.getByText('Item'), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test('pulls on a text field with one line, as it does not scroll', () => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh onRefresh={onRefresh}>
      <input aria-label="Name" />
    </PullToRefresh>,
  );

  pull(screen.getByRole('textbox', { name: 'Name' }), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test('pulls inside a PullToRefresh that is a dialog itself', () => {
  const onRefresh = vi.fn();
  render(
    <PullToRefresh as="dialog" open onRefresh={onRefresh}>
      <span>Item</span>
    </PullToRefresh>,
  );

  pull(screen.getByText('Item'), [15, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});

test.each(['touchstart', 'touchmove', 'touchend'])(
  'respects a cancelled %s',
  (event) => {
    const onRefresh = vi.fn();
    render(<List onRefresh={onRefresh} />);
    const item = screen.getByText('Item');
    item.addEventListener(event, (e) => e.preventDefault(), { passive: false });
    pull(item, [20, 100]);

    expect(onRefresh).not.toHaveBeenCalled();
  },
);

test('a React child can cancel release without blocking the next pull', () => {
  const onRefresh = vi.fn();
  let cancel = true;
  render(
    <PullToRefresh data-testid="root" onRefresh={onRefresh}>
      <div
        onTouchEnd={(event) => {
          if (cancel) {
            event.preventDefault();
          }
        }}
      >
        Child
      </div>
    </PullToRefresh>,
  );
  const child = screen.getByText('Child');
  pull(child, [20, 100]);

  expect(indicator()).not.toHaveAttribute('data-pulling');
  expect(onRefresh).not.toHaveBeenCalled();

  cancel = false;
  pull(child, [20, 100]);

  expect(onRefresh).toHaveBeenCalledTimes(1);
});
