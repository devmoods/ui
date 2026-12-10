import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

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

// jsdom has no layout, so give the box a size that can scroll.
function setScrollSize(element: HTMLElement, scroll: number, client: number) {
  Object.defineProperty(element, 'scrollHeight', { value: scroll });
  Object.defineProperty(element, 'clientHeight', { value: client });
}

beforeEach(() => {
  vi.useFakeTimers();
  navigator.vibrate = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  window.scrollY = 0;
});

test('tracks pull progress, refreshes when pulled far enough, and works with non-cancelable moves', async () => {
  // Indicator tracks finger and clamps at 0 when pulled back above start.
  const tracking = render(<List />);
  const trackedItem = screen.getByText('Item');
  fireEvent.touchStart(trackedItem, touch(100, 100));
  fireEvent.touchMove(trackedItem, touch(100, 145));
  expect(indicator()).toHaveAttribute('data-pulling');
  expect(indicator().style.getPropertyValue('--pull')).toBe('0.5');

  fireEvent.touchMove(trackedItem, touch(100, 80));
  expect(indicator().style.getPropertyValue('--pull')).toBe('0');

  fireEvent.touchEnd(trackedItem, { touches: [] });
  expect(indicator()).not.toHaveAttribute('data-pulling');
  expect(indicator().style.getPropertyValue('--pull')).toBe('');
  tracking.unmount();

  // Pulling far enough prevents default, vibrates, refreshes, and ignores overlapping pulls.
  let resolve!: () => void;
  const onRefresh = vi.fn(() => new Promise<void>((done) => (resolve = done)));
  const refreshing = render(<List onRefresh={onRefresh} />);

  const results = pull(screen.getByText('Item'), [5, 30, 60, 95]);
  expect(results).toEqual([false, false, false, false]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(navigator.vibrate).toHaveBeenCalledTimes(1);

  const root = screen.getByTestId('root');
  expect(root).toHaveAttribute('aria-busy', 'true');
  expect(indicator().className).toMatch(/refreshing/);
  expect(indicator()).not.toHaveAttribute('data-pulling');

  // A new pull while refreshing does nothing, while still blocking browser reload.
  expect(pull(screen.getByText('Item'), [20, 95])).toEqual([false, false]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(indicator()).not.toHaveAttribute('data-pulling');

  // The spinner stays until the promise settles.
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(root).toHaveAttribute('aria-busy', 'true');
  await act(async () => resolve());
  expect(root).not.toHaveAttribute('aria-busy');
  expect(indicator().className).not.toMatch(/refreshing/);
  refreshing.unmount();

  // Still pulls when the browser dispatches non-cancelable touchmove events.
  const nonCancelableRefresh = vi.fn();
  const nonCancelable = render(<List onRefresh={nonCancelableRefresh} />);
  const item = screen.getByText('Item');
  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, { ...touch(100, 105), cancelable: false });
  fireEvent.touchMove(item, { ...touch(100, 200), cancelable: false });
  fireEvent.touchEnd(item, { touches: [] });
  expect(nonCancelableRefresh).toHaveBeenCalledTimes(1);
  nonCancelable.unmount();
});

test('does not refresh on short, reversed, cancelled, multi-touch, wrong-direction, or disabled pulls', () => {
  const onRefresh = vi.fn();
  const { rerender } = render(<List onRefresh={onRefresh} />);
  const item = screen.getByText('Item');

  // Short pull
  pull(item, [20, 60]);
  expect(onRefresh).not.toHaveBeenCalled();
  expect(navigator.vibrate).not.toHaveBeenCalled();

  // Pulling past the threshold then back up ticks once and does not refresh.
  pull(item, [20, 95, 100, 40]);
  expect(onRefresh).not.toHaveBeenCalled();
  expect(navigator.vibrate).toHaveBeenCalledTimes(1);

  // Cancelled touch
  pull(item, [20, 95], 'touchCancel');
  expect(onRefresh).not.toHaveBeenCalled();
  expect(indicator()).not.toHaveAttribute('data-pulling');

  // Second finger added mid-pull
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

  // Touch starting with two fingers
  fireEvent.touchStart(item, {
    touches: [
      { clientX: 100, clientY: 100 },
      { clientX: 200, clientY: 100 },
    ],
  });
  fireEvent.touchMove(item, touch(100, 200));
  fireEvent.touchEnd(item, { touches: [] });
  expect(onRefresh).not.toHaveBeenCalled();

  // Moving up or sideways scrolls as normal
  expect(pull(item, [-5, -20, 100])).toEqual([true, true, true]);
  fireEvent.touchStart(item, touch(100, 100));
  expect(fireEvent.touchMove(item, touch(105, 102))).toBe(true);
  expect(fireEvent.touchMove(item, touch(130, 110))).toBe(true);
  expect(fireEvent.touchMove(item, touch(130, 300))).toBe(true);
  fireEvent.touchEnd(item, { touches: [] });
  expect(onRefresh).not.toHaveBeenCalled();

  // Disabled
  rerender(<List onRefresh={onRefresh} disabled />);
  expect(pull(item, [20, 100])).toEqual([true, true]);
  expect(onRefresh).not.toHaveBeenCalled();
});

test('respects page, nested, and ancestor scroll containers', () => {
  // Page scrolled down
  const onRefresh = vi.fn();
  const pageScrolled = render(<List onRefresh={onRefresh} />);
  window.scrollY = 50;
  expect(pull(screen.getByText('Item'), [20, 100])).toEqual([true, true]);
  expect(onRefresh).not.toHaveBeenCalled();

  // Inner scroll area scrolled down
  window.scrollY = 0;
  screen.getByTestId('scroller').scrollTop = 50;
  pull(screen.getByText('Item'), [20, 100]);
  expect(onRefresh).not.toHaveBeenCalled();
  pageScrolled.unmount();

  // Outer scrollable container at the top ignores window.scrollY
  const outerAtTop = render(
    <div data-testid="outer" style={{ overflowY: 'auto' }}>
      <List onRefresh={onRefresh} />
    </div>,
  );
  setScrollSize(screen.getByTestId('outer'), 1000, 500);
  window.scrollY = 50;
  pull(screen.getByText('Item'), [20, 100]);
  expect(onRefresh).toHaveBeenCalledTimes(1);

  // Outer scroll container scrolled down blocks pull
  window.scrollY = 0;
  screen.getByTestId('outer').scrollTop = 50;
  pull(screen.getByText('Item'), [20, 100]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  outerAtTop.unmount();

  // An ancestor with overflowY: auto that cannot scroll is not the scroll area
  const nonScrollableOuter = render(
    <main data-testid="outer" style={{ overflowY: 'auto' }}>
      <List onRefresh={onRefresh} />
    </main>,
  );
  setScrollSize(screen.getByTestId('outer'), 500, 500);
  window.scrollY = 500;
  expect(pull(screen.getByText('Item'), [20, 100])).toEqual([true, true]);
  expect(onRefresh).toHaveBeenCalledTimes(1);
  nonScrollableOuter.unmount();
});

test('manages minimum spinner duration and external refreshing state', async () => {
  // Sync, fast-resolving, and rejecting refreshes all spin briefly then stop.
  const cases: Array<[string, () => void | Promise<void>]> = [
    ['sync', () => {}],
    ['fast promise', () => Promise.resolve()],
    ['rejected promise', () => Promise.reject(new Error('Offline'))],
  ];
  for (const [label, handler] of cases) {
    const view = render(<List onRefresh={handler} />);
    pull(screen.getByText('Item'), [20, 100]);
    const root = screen.getByTestId('root');
    expect(root, `${label}: busy immediately`).toHaveAttribute(
      'aria-busy',
      'true',
    );
    await act(() => vi.advanceTimersByTimeAsync(100));
    if (label === 'fast promise') {
      expect(root, 'fast promise stays busy at 100ms').toHaveAttribute(
        'aria-busy',
        'true',
      );
    }
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(root, `${label}: clears after 500ms`).not.toHaveAttribute(
      'aria-busy',
    );
    view.unmount();
  }

  // Controlled `refreshing` prop toggles the spinner and cancels an active pull.
  const onRefresh = vi.fn();
  const controlled = render(<List onRefresh={onRefresh} refreshing />);
  const root = screen.getByTestId('root');
  expect(root).toHaveAttribute('aria-busy', 'true');
  expect(indicator().className).toMatch(/refreshing/);

  controlled.rerender(<List onRefresh={onRefresh} refreshing={false} />);
  expect(root).not.toHaveAttribute('aria-busy');

  const item = screen.getByText('Item');
  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchMove(item, touch(100, 150));
  expect(indicator()).toHaveAttribute('data-pulling');

  controlled.rerender(<List onRefresh={onRefresh} refreshing />);
  expect(fireEvent.touchMove(item, touch(100, 200))).toBe(false);
  expect(indicator()).not.toHaveAttribute('data-pulling');
  fireEvent.touchEnd(item, { touches: [] });
  expect(onRefresh).not.toHaveBeenCalled();
  controlled.unmount();
});

test('suppresses accidental clicks after a pull without blocking taps or keyboard activation', async () => {
  // Pull that refreshes suppresses the trailing click.
  const onRefreshClick = vi.fn((e: MouseEvent) => e.preventDefault());
  const refreshing = render(<List />);
  const refreshItem = screen.getByText('Item');
  refreshItem.addEventListener('click', onRefreshClick);
  fireEvent.pointerDown(refreshItem);
  await act(async () => pull(refreshItem, [20, 100]));
  fireEvent.click(refreshItem, { detail: 1 });
  expect(onRefreshClick).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(500));
  refreshing.unmount();

  // Short pull suppresses trailing click, while a subsequent tap or new touch works.
  const onLinkClick = vi.fn((e: MouseEvent) => e.preventDefault());
  const shortPull = render(<List />);
  const item = screen.getByText('Item');
  item.addEventListener('click', onLinkClick);

  fireEvent.pointerDown(item);
  pull(item, [20, 50]);
  fireEvent.click(item, { detail: 1 });
  expect(onLinkClick).not.toHaveBeenCalled();

  fireEvent.pointerDown(item);
  fireEvent.click(item, { detail: 1 });
  expect(onLinkClick).toHaveBeenCalledTimes(1);

  // A new unmoved touch clears the guard from the last pull.
  pull(item, [20, 40]);
  fireEvent.touchStart(item, touch(100, 100));
  fireEvent.touchEnd(item, { touches: [] });
  fireEvent.click(item, { detail: 1 });
  expect(onLinkClick).toHaveBeenCalledTimes(2);
  shortPull.unmount();

  // Keyboard activation after a pull is not suppressed.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const onButtonClick = vi.fn();
  const keyboard = render(
    <PullToRefresh onRefresh={() => {}}>
      <button onClick={onButtonClick}>Open</button>
    </PullToRefresh>,
  );
  const button = screen.getByText('Open');
  fireEvent.pointerDown(button);
  pull(button, [20, 40]);

  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  button.focus();
  await user.keyboard('{Enter}');
  expect(onButtonClick).toHaveBeenCalledTimes(1);
  keyboard.unmount();
});

test('falls back to a hidden switch when vibrate is missing and respects userActivation', async () => {
  // Does not vibrate before the user has activated the page.
  Object.defineProperty(navigator, 'userActivation', {
    value: { hasBeenActive: false },
    configurable: true,
  });
  const inactive = render(<List />);
  pull(screen.getByText('Item'), [20, 100]);
  expect(navigator.vibrate).not.toHaveBeenCalled();
  // @ts-expect-error clean up the stub
  delete navigator.userActivation;
  inactive.unmount();

  // Falls back to an iOS switch element without leaking click/input/change events.
  // @ts-expect-error iOS has no vibrate
  delete navigator.vibrate;
  const onEvent = vi.fn();
  for (const type of ['click', 'input', 'change']) {
    document.addEventListener(type, onEvent);
  }
  const fallback = render(<List />);
  try {
    pull(screen.getByText('Item'), [20, 100]);
    const toggle = document.querySelector<HTMLInputElement>('input[switch]');
    expect(toggle?.checked).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(500));
    pull(screen.getByText('Item'), [20, 100]);
    expect(toggle?.checked).toBe(false);
    expect(document.querySelectorAll('input[switch]')).toHaveLength(1);
    expect(onEvent).not.toHaveBeenCalled();
  } finally {
    for (const type of ['click', 'input', 'change']) {
      document.removeEventListener(type, onEvent);
    }
    fallback.unmount();
  }
});

test('keeps the user element, ref, className, and style', () => {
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
