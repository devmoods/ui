import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity, useRef } from 'react';

import { useSwipeToClose } from './useSwipeToClose';

function Menu({
  enabled = true,
  onClose,
  onLinkClick,
  withOverlay = true,
}: {
  enabled?: boolean;
  onClose: () => void;
  onLinkClick?: () => void;
  withOverlay?: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const handlers = useSwipeToClose({
    enabled,
    onClose,
    panelRef,
    overlayRef: withOverlay ? overlayRef : undefined,
  });

  return (
    <>
      <div data-testid="overlay" ref={overlayRef} {...handlers} />
      <aside data-testid="panel" ref={panelRef} {...handlers}>
        <a href="#home" onClick={onLinkClick}>
          Home
        </a>
      </aside>
    </>
  );
}

function Toast({
  onClose,
  directions,
}: {
  onClose: () => void;
  directions?: ('left' | 'right' | 'up' | 'down')[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const handlers = useSwipeToClose({
    enabled: true,
    onClose,
    panelRef: ref,
    overlayRef: ref,
    directions,
  });
  return <div data-testid="toast" ref={ref} {...handlers} />;
}

function Sheet({
  onClose,
  rubberBand,
}: {
  onClose: () => void;
  rubberBand?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const handlers = useSwipeToClose({
    enabled: true,
    onClose,
    panelRef,
    overlayRef,
    directions: ['down'],
    rubberBand,
  });
  return (
    <>
      <div data-testid="overlay" ref={overlayRef} />
      <div data-testid="panel" ref={panelRef} {...handlers}>
        <div data-testid="scroller" style={{ overflowY: 'auto' }}>
          <div style={{ overflowX: 'scroll' }}>
            <button>Item</button>
          </div>
        </div>
      </div>
    </>
  );
}

let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  // The release animation removes its inline styles after a timeout.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const down = (element: HTMLElement, x = 200, y = 200) =>
  fireEvent.pointerDown(element, {
    pointerId: 1,
    isPrimary: true,
    clientX: x,
    clientY: y,
  });

const move = (element: HTMLElement, x: number, y = 200) =>
  fireEvent.pointerMove(element, { pointerId: 1, clientX: x, clientY: y });

const up = (element: HTMLElement) =>
  fireEvent.pointerUp(element, { pointerId: 1 });

function setWidth(element: HTMLElement, width: number) {
  Object.defineProperty(element, 'offsetWidth', {
    configurable: true,
    value: width,
  });
}

function setScroll(
  element: HTMLElement,
  values: Partial<
    Record<
      | 'scrollTop'
      | 'scrollHeight'
      | 'clientHeight'
      | 'scrollLeft'
      | 'scrollWidth'
      | 'clientWidth',
      number
    >
  >,
) {
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(element, key, { configurable: true, value });
  }
}

function swipe(
  element: HTMLElement,
  moves: { x: number; y?: number }[],
  { duration = 1000, pointerId = 1, end = 'up' as 'up' | 'cancel' } = {},
) {
  fireEvent.pointerDown(element, {
    pointerId,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  for (const { x, y = 0 } of moves) {
    fireEvent.pointerMove(element, {
      pointerId,
      clientX: 200 + x,
      clientY: 200 + y,
    });
  }
  now += duration;
  if (end === 'up') {
    fireEvent.pointerUp(element, { pointerId, clientX: 200, clientY: 200 });
  } else {
    fireEvent.pointerCancel(element, { pointerId });
  }
}

// Returns false when the listener stopped the browser from scrolling.
const touchMove = () => fireEvent.touchMove(document, { cancelable: true });

test('tracks drag progress, fades the overlay, and closes or springs back by distance', () => {
  const onClose = vi.fn();
  const menu = render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  // Follows the finger, fades the overlay, and clamps at 0.
  down(panel);
  move(panel, 150);
  expect(panel.style.transform).toBe('translateX(-50px)');
  expect(panel.style.transition).toBe('none');
  expect(overlay.style.opacity).toBe('0');
  move(panel, 260);
  expect(panel.style.transform).toBe('translateX(0px)');
  up(panel);
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');

  // A drag that stays at the start resets without closing.
  swipe(panel, [{ x: 40 }]);
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');

  // Short, slow swipe springs back and clears inline styles after timeout.
  swipe(panel, [{ x: -50 }]);
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(0px)');
  expect(overlay.style.opacity).toBe('1');
  vi.runAllTimers();
  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');

  // Long swipe closes, slides out, fades overlay, and clears styles after timeout.
  swipe(panel, [{ x: -20 }, { x: -100 }]);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(panel.style.transform).toBe('translateX(-100%)');
  expect(panel.style.transition).toMatch(/^transform \d+ms cubic-bezier/);
  expect(overlay.style.opacity).toBe('0');
  expect(overlay.style.transition).toMatch(/^opacity \d+ms cubic-bezier/);
  vi.runAllTimers();
  expect(panel.style.transform).toBe('');
  expect(panel.style.transition).toBe('');
  expect(overlay.style.opacity).toBe('');

  // Can also be swiped from the overlay.
  swipe(overlay, [{ x: -120 }]);
  expect(onClose).toHaveBeenCalledTimes(2);
  vi.runAllTimers();
  menu.unmount();

  // Works without an overlay.
  const noOverlay = render(<Menu onClose={onClose} withOverlay={false} />);
  swipe(screen.getByTestId('panel'), [{ x: -120 }]);
  expect(onClose).toHaveBeenCalledTimes(3);
  vi.runAllTimers();
  noOverlay.unmount();

  // Fades the overlay even when the panel ref is not mounted yet.
  function OverlayOnly() {
    const panelRef = useRef<HTMLElement>(null);
    const overlayRef = useRef<HTMLDivElement>(null);
    const handlers = useSwipeToClose({
      enabled: true,
      onClose,
      panelRef,
      overlayRef,
    });
    return <div data-testid="overlay" ref={overlayRef} {...handlers} />;
  }
  const overlayOnly = render(<OverlayOnly />);
  const soloOverlay = screen.getByTestId('overlay');
  down(soloOverlay);
  move(soloOverlay, 0);
  expect(soloOverlay.style.opacity).toBe('0');
  up(soloOverlay);
  expect(onClose).toHaveBeenCalledTimes(4);
  vi.runAllTimers();

  swipe(soloOverlay, [{ x: -30 }]);
  down(soloOverlay);
  move(soloOverlay, 150);
  expect(soloOverlay.style.opacity).toBe('1');
  move(soloOverlay, 140);
  expect(soloOverlay.style.opacity).toBe('0');
  overlayOnly.unmount();
});

test('computes release velocity and curve from the end of the drag', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  setWidth(panel, 300);

  // Release curve matches finger speed (1px/ms with 200px to go -> 450ms).
  down(panel);
  move(panel, 150);
  now = 50;
  move(panel, 100);
  now = 100;
  up(panel);
  expect(panel.style.transition).toBe(
    'transform 450ms cubic-bezier(0.32, 0.72, 0, 1)',
  );
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  // Slow release starts from rest; fast release is clamped.
  swipe(panel, [{ x: -100 }]);
  expect(panel.style.transition).toBe(
    'transform 500ms cubic-bezier(0.32, 0, 0, 1)',
  );
  vi.runAllTimers();

  swipe(panel, [{ x: -100 }], { duration: 10 });
  expect(panel.style.transition).toBe(
    'transform 200ms cubic-bezier(0.1, 1, 0, 1)',
  );
  vi.runAllTimers();

  // Fast flick closes, but a tiny fast move does not.
  onClose.mockClear();
  swipe(panel, [{ x: -30 }], { duration: 30 });
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  swipe(panel, [{ x: -12 }], { duration: 1 });
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  // Only the end of a long drag counts for speed.
  now = 0;
  down(panel);
  move(panel, 170);
  for (let i = 1; i <= 10; i++) {
    now = i * 100;
    move(panel, 170 - i);
  }
  now = 1050;
  up(panel);
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  // Moving back toward open as it is let go stays open.
  now = 0;
  down(panel);
  now = 200;
  move(panel, 50);
  now = 250;
  move(panel, 80);
  now = 260;
  up(panel);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(panel.style.transform).toBe('translateX(0px)');
});

test('can be caught while springing back from matrix or translate, but not while closing', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');

  // Caught mid-spring-back using computed matrix.
  swipe(panel, [{ x: -50 }]);
  const getComputedStyle = vi
    .spyOn(window, 'getComputedStyle')
    .mockReturnValue({
      transform: 'matrix(1, 0, 0, 1, -40, 0)',
    } as CSSStyleDeclaration);
  try {
    down(panel);
    move(panel, 190);
    expect(panel.style.transform).toBe('translateX(-40px)');
    move(panel, 180);
    expect(panel.style.transform).toBe('translateX(-50px)');
    // The old spring-back timer no longer clears inline styles.
    vi.runAllTimers();
    expect(panel.style.transform).toBe('translateX(-50px)');
    up(panel);
    vi.runAllTimers();
  } finally {
    getComputedStyle.mockRestore();
  }

  // Reads current offset from translateX(...) and from 'none'.
  swipe(panel, [{ x: -50 }]);
  panel.style.transform = 'translateX(-30px)';
  down(panel);
  move(panel, 190);
  expect(panel.style.transform).toBe('translateX(-30px)');
  up(panel);
  vi.runAllTimers();

  swipe(panel, [{ x: -50 }]);
  panel.style.transform = 'none';
  down(panel);
  move(panel, 190);
  expect(panel.style.transform).toBe('translateX(0px)');
  move(panel, 180);
  expect(panel.style.transform).toBe('translateX(-10px)');
  up(panel);
  vi.runAllTimers();

  // Cannot be caught once closing.
  swipe(panel, [{ x: -100 }]);
  down(panel);
  move(panel, 150);
  expect(panel.style.transform).toBe('translateX(-100%)');
});

test('ignores disabled state, vertical scroll, prevented pointerdown, and secondary or other pointers', () => {
  const onClose = vi.fn();
  const menu = render(<Menu onClose={onClose} enabled={false} />);
  const panel = screen.getByTestId('panel');

  // Disabled
  swipe(panel, [{ x: -120 }]);
  expect(onClose).not.toHaveBeenCalled();

  // Secondary pointer
  menu.rerender(<Menu onClose={onClose} />);
  fireEvent.pointerDown(panel, { pointerId: 2, isPrimary: false });
  fireEvent.pointerMove(panel, { pointerId: 2, clientX: -500 });
  fireEvent.pointerUp(panel, { pointerId: 2 });
  expect(onClose).not.toHaveBeenCalled();

  // Vertical scroll
  swipe(panel, [
    { x: -2, y: 4 },
    { x: -5, y: 40 },
    { x: -120, y: 40 },
  ]);
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');

  // Other pointer move/up ignored while primary pointer is down
  down(panel);
  fireEvent.pointerMove(panel, { pointerId: 2, clientX: 0, clientY: 200 });
  fireEvent.pointerUp(panel, { pointerId: 2 });
  expect(panel.style.transform).toBe('');
  up(panel);
  expect(onClose).not.toHaveBeenCalled();

  // Cancelled second pointer does not interrupt an active swipe
  down(panel);
  move(panel, 120);
  fireEvent.pointerCancel(panel, { pointerId: 2 });
  expect(panel.style.transform).toBe('translateX(-80px)');
  move(panel, 100);
  expect(panel.style.transform).toBe('translateX(-100px)');
  up(panel);
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();
  menu.unmount();

  // Does not start when pointerdown was prevented by a child.
  const sheet = render(<Sheet onClose={vi.fn()} />);
  const sheetPanel = screen.getByTestId('panel');
  const item = screen.getByRole('button');
  item.addEventListener('pointerdown', (e) => e.preventDefault());
  down(item);
  move(item, 200, 300);
  expect(touchMove()).toBe(true);
  expect(sheetPanel.style.transform).toBe('');
  sheet.unmount();
});

test('handles mouse drags and pointer cancel', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  // Mouse released outside the panel does not drag when it returns with buttons: 0.
  fireEvent.pointerDown(panel, {
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
    buttons: 1,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerUp(document.body, { pointerId: 1, pointerType: 'mouse' });
  fireEvent.pointerMove(panel, {
    pointerId: 1,
    pointerType: 'mouse',
    buttons: 0,
    clientX: 50,
    clientY: 200,
  });
  fireEvent.pointerUp(panel, { pointerId: 1, pointerType: 'mouse' });
  expect(panel.style.transform).toBe('');
  expect(onClose).not.toHaveBeenCalled();

  // Mouse drag with button held still swipes.
  const mouse = { pointerId: 1, pointerType: 'mouse', buttons: 1 };
  fireEvent.pointerDown(panel, {
    ...mouse,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(panel, { ...mouse, clientX: 50, clientY: 200 });
  expect(panel.style.transform).not.toBe('');
  fireEvent.pointerUp(panel, { ...mouse, buttons: 0 });
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  // Cancel resets without closing; cancel before drag starts does not stop spring-back.
  onClose.mockClear();
  swipe(panel, [{ x: -120 }], { end: 'cancel' });
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(0px)');

  down(panel);
  fireEvent.pointerCancel(panel, { pointerId: 1 });
  expect(panel.style.transform).toBe('translateX(0px)');

  vi.runAllTimers();
  expect(panel.style.transform).toBe('');

  down(panel);
  fireEvent.pointerCancel(panel, { pointerId: 1 });
  expect(panel.style.transform).toBe('');
});

test('suppresses accidental link clicks after a swipe without blocking taps, keyboard, or post-cancel clicks', async () => {
  vi.useRealTimers();
  const user = userEvent.setup();
  const onLinkClick = vi.fn();
  render(<Menu onClose={vi.fn()} onLinkClick={onLinkClick} />);
  const panel = screen.getByTestId('panel');
  const link = screen.getByRole('link', { name: 'Home' });

  // Trailing click from a swipe is suppressed, while a normal tap works.
  swipe(panel, [{ x: -50 }]);
  fireEvent.click(link, { detail: 1 });
  expect(onLinkClick).not.toHaveBeenCalled();

  await user.click(link);
  expect(onLinkClick).toHaveBeenCalledTimes(1);

  // Enter on a link after a touch swipe follows it.
  swipe(panel, [{ x: -30 }]);
  link.focus();
  await user.keyboard('{Enter}');
  expect(onLinkClick).toHaveBeenCalledTimes(2);

  // Click after a cancelled swipe follows the link.
  swipe(panel, [{ x: -30 }], { end: 'cancel' });
  fireEvent.click(link, { detail: 1 });
  expect(onLinkClick).toHaveBeenCalledTimes(3);
});

test('handles enabled state toggles, Activity hiding, and unmount cleanup', () => {
  const onClose = vi.fn();
  const menu = render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  // Reopening right after swipe-close clears close styles; old timer becomes a no-op.
  swipe(panel, [{ x: -120 }]);
  expect(onClose).toHaveBeenCalledTimes(1);
  menu.rerender(<Menu onClose={onClose} enabled={false} />);
  expect(panel.style.transform).toBe('translateX(-100%)');

  menu.rerender(<Menu onClose={onClose} />);
  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');
  vi.runAllTimers();
  expect(panel.style.transform).toBe('');

  // Disabling during a drag ends the drag immediately.
  down(panel);
  move(panel, 150);
  expect(panel.style.transform).toBe('translateX(-50px)');
  menu.rerender(<Menu onClose={onClose} enabled={false} />);
  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');
  move(panel, 50);
  up(panel);
  expect(panel.style.transform).toBe('');
  expect(onClose).toHaveBeenCalledTimes(1);

  // Disabling during a release lets the release finish.
  menu.rerender(<Menu onClose={onClose} />);
  swipe(panel, [{ x: -30 }]);
  down(panel);
  menu.rerender(<Menu onClose={onClose} enabled={false} />);
  expect(panel.style.transform).toBe('translateX(0px)');
  vi.runAllTimers();
  expect(panel.style.transform).toBe('');
  menu.unmount();

  // Hiding with <Activity> during a release or drag leaves no inline styles and ends the drag.
  const activity = render(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );
  const actPanel = screen.getByTestId('panel');
  const actOverlay = screen.getByTestId('overlay');

  swipe(actPanel, [{ x: -120 }]);
  expect(actPanel.style.transform).toBe('translateX(-100%)');
  activity.rerender(
    <Activity mode="hidden">
      <Menu onClose={onClose} />
    </Activity>,
  );
  vi.runAllTimers();
  activity.rerender(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );
  expect(actPanel.style.transform).toBe('');
  expect(actPanel.style.transition).toBe('');
  expect(actOverlay.style.opacity).toBe('');

  down(actPanel);
  move(actPanel, 150);
  expect(actPanel.style.transform).toBe('translateX(-50px)');
  activity.rerender(
    <Activity mode="hidden">
      <Menu onClose={onClose} />
    </Activity>,
  );
  activity.rerender(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );
  expect(actPanel.style.transform).toBe('');
  expect(actOverlay.style.opacity).toBe('');
  const closesBeforeUp = onClose.mock.calls.length;
  up(actPanel);
  expect(onClose).toHaveBeenCalledTimes(closesBeforeUp);
  expect(actPanel.style.transform).toBe('');
  activity.unmount();

  // Unmounting cancels any pending spring-back timer.
  const toastView = render(<Toast onClose={vi.fn()} />);
  swipe(screen.getByTestId('toast'), [{ x: -40 }]);
  expect(vi.getTimerCount()).toBe(1);
  toastView.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

test('supports multi-directional swipes and axis-specific catching', () => {
  // Swiping away in several allowed directions.
  const onClose = vi.fn();
  const multi = render(
    <Toast onClose={onClose} directions={['left', 'right', 'up']} />,
  );
  const toast = screen.getByTestId('toast');

  swipe(toast, [{ x: 120 }]);
  expect(toast.style.transform).toBe('translateX(100%)');
  expect(toast.style.transition).toMatch(/^transform .+, opacity /);
  vi.runAllTimers();
  swipe(toast, [{ x: -120 }]);
  vi.runAllTimers();
  swipe(toast, [{ x: 0, y: -120 }]);
  expect(toast.style.transform).toBe('translateY(-100%)');
  expect(onClose).toHaveBeenCalledTimes(3);
  vi.runAllTimers();

  // Spring-back on one axis does not reset a drag started on the other axis.
  swipe(toast, [{ x: 0, y: -40 }]);
  expect(toast.style.transform).toBe('translateY(0px)');
  down(toast);
  move(toast, 230);
  expect(toast.style.transform).toBe('translateX(30px)');
  vi.runAllTimers();
  expect(toast.style.transform).toBe('translateX(30px)');
  expect(toast.style.transition).toBe('none');
  move(toast, 240);
  expect(toast.style.transform).toBe('translateX(40px)');
  up(toast);
  vi.runAllTimers();
  multi.unmount();

  // Moves and fades along the swiped axis and cannot be pulled the opposite way.
  const upOnly = render(<Toast onClose={vi.fn()} directions={['up']} />);
  const upToast = screen.getByTestId('toast');
  down(upToast);
  move(upToast, 200, 150);
  expect(upToast.style.transform).toBe('translateY(-50px)');
  expect(upToast.style.opacity).toBe('0');
  move(upToast, 200, 260);
  expect(upToast.style.transform).toBe('translateY(0px)');
  upOnly.unmount();

  // Ignores disallowed directions.
  const downClose = vi.fn();
  const downOnly = render(<Toast onClose={downClose} directions={['down']} />);
  const downToast = screen.getByTestId('toast');
  swipe(downToast, [{ x: 0, y: -120 }]);
  swipe(downToast, [{ x: 120 }]);
  expect(downClose).not.toHaveBeenCalled();
  vi.runAllTimers();
  swipe(downToast, [{ x: 0, y: 120 }]);
  expect(downClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();
  downOnly.unmount();

  // Catches on the axis it springs back along, while another axis starts from 0.
  const axisCatch = render(
    <Toast onClose={vi.fn()} directions={['right', 'up']} />,
  );
  const catchToast = screen.getByTestId('toast');
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    transform: 'matrix(1, 0, 0, 1, 0, -20)',
  } as CSSStyleDeclaration);

  swipe(catchToast, [{ x: 0, y: -40 }]);
  down(catchToast);
  move(catchToast, 200, 190);
  expect(catchToast.style.transform).toBe('translateY(-20px)');
  now += 1000;
  up(catchToast);

  swipe(catchToast, [{ x: 0, y: -40 }]);
  down(catchToast);
  move(catchToast, 215);
  expect(catchToast.style.transform).toBe('translateX(15px)');
  axisCatch.unmount();
});

test('supports rubber-band resistance and catching during rubber-band spring-back', () => {
  const onClose = vi.fn();
  render(<Sheet onClose={onClose} rubberBand />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  // Moves slightly the wrong way with diminishing resistance and never closes.
  down(panel);
  move(panel, 200, 100);
  // 60 * (1 - 1 / (0.55 * 100 / 60 + 1))
  expect(panel.style.transform).toMatch(/^translateY\(-28\.69\d*px\)$/);
  expect(overlay.style.opacity).toBe('1');
  move(panel, 200, -800);
  expect(parseFloat(panel.style.transform.slice(11))).toBeGreaterThan(-60);

  now = 10;
  up(panel);
  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateY(0px)');
  vi.runAllTimers();

  // Can be caught where it is, and clamps if caught past the rubber-band limit.
  swipe(panel, [{ x: 0, y: -100 }]);
  const getComputedStyle = vi
    .spyOn(window, 'getComputedStyle')
    .mockReturnValue({
      transform: 'matrix(1, 0, 0, 1, 0, -28.69565)',
    } as CSSStyleDeclaration);
  down(panel);
  move(panel, 200, 190);
  expect(parseFloat(panel.style.transform.slice(11))).toBeCloseTo(-28.7, 1);

  up(panel);
  getComputedStyle.mockReturnValue({
    transform: 'matrix(1, 0, 0, 1, 0, -80)',
  } as CSSStyleDeclaration);
  down(panel);
  move(panel, 200, 190);
  expect(parseFloat(panel.style.transform.slice(11))).toBeCloseTo(-59, 0);
});

test('coordinates with vertical and horizontal scroll areas', () => {
  // Vertical scroll area: swipes down only when at the top; moving up scrolls.
  const onClose = vi.fn();
  const sheet = render(<Sheet onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const scroller = screen.getByTestId('scroller');
  const item = screen.getByRole('button');
  setScroll(scroller, { scrollTop: 40, scrollHeight: 500, clientHeight: 200 });

  down(item);
  move(item, 200, 204);
  expect(touchMove()).toBe(true);
  move(item, 200, 300);
  expect(touchMove()).toBe(true);
  up(item);
  expect(panel.style.transform).toBe('');

  setScroll(scroller, { scrollTop: 0 });
  down(item);
  move(item, 200, 204);
  expect(touchMove()).toBe(false);
  move(item, 200, 300);
  expect(touchMove()).toBe(false);
  expect(panel.style.transform).toBe('translateY(100px)');
  up(item);
  expect(onClose).toHaveBeenCalledTimes(1);
  vi.runAllTimers();

  down(item);
  move(item, 200, 100);
  expect(touchMove()).toBe(true);
  expect(panel.style.transform).toBe('');
  sheet.unmount();

  // At the bottom of a scroll area, a rubber-band sheet claims upward swipes.
  const rubberSheet = render(<Sheet onClose={vi.fn()} rubberBand />);
  setScroll(screen.getByTestId('scroller'), {
    scrollTop: 300,
    scrollHeight: 500,
    clientHeight: 200,
  });
  const rubberItem = screen.getByRole('button');
  down(rubberItem);
  move(rubberItem, 200, 100);
  expect(touchMove()).toBe(false);
  expect(screen.getByTestId('panel').style.transform).toMatch(/^translateY\(-/);
  rubberSheet.unmount();

  // Horizontal scroll area: leaves sideways moves to the row until it hits the end.
  function Drawer() {
    const panelRef = useRef<HTMLDivElement>(null);
    const handlers = useSwipeToClose({
      enabled: true,
      onClose: vi.fn(),
      panelRef,
    });
    return (
      <div data-testid="panel" ref={panelRef} {...handlers}>
        <div data-testid="row" style={{ overflowX: 'auto' }}>
          <button>Item</button>
        </div>
      </div>
    );
  }
  const drawer = render(<Drawer />);
  const drawerPanel = screen.getByTestId('panel');
  const row = screen.getByTestId('row');
  const drawerItem = screen.getByRole('button');

  setScroll(row, { scrollLeft: 0, scrollWidth: 600, clientWidth: 300 });
  down(drawerItem);
  move(drawerItem, 150);
  expect(drawerPanel.style.transform).toBe('');
  up(drawerItem);

  setScroll(row, { scrollLeft: 300 });
  down(drawerItem);
  move(drawerItem, 150);
  expect(drawerPanel.style.transform).toBe('translateX(-50px)');
  drawer.unmount();
});
