import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Activity, useRef, useState } from 'react';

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

test('closes when swiped far enough to the left', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  const overlay = screen.getByTestId('overlay');

  swipe(panel, [{ x: -20 }, { x: -100 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
  // It slides on out from where it was let go, and the overlay fades out.
  expect(panel.style.transform).toBe('translateX(-100%)');
  expect(panel.style.transition).toMatch(/^transform \d+ms cubic-bezier/);
  expect(overlay.style.opacity).toBe('0');
  expect(overlay.style.transition).toMatch(/^opacity \d+ms cubic-bezier/);

  // Both stay visible while they slide and fade, also when the CSS hides
  // them with `visibility` when closed.
  const duration = /^transform (\d+ms)/.exec(panel.style.transition)![1];

  expect(panel.style.transition).toMatch(
    new RegExp(`, visibility ${duration}$`),
  );
  expect(overlay.style.transition).toMatch(
    new RegExp(`, visibility ${duration}$`),
  );

  // Then the CSS for the closed panel takes over.
  vi.runAllTimers();

  expect(panel.style.transform).toBe('');
  expect(panel.style.transition).toBe('');
  expect(overlay.style.opacity).toBe('');
});

test('the release starts at the speed of the finger', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  setWidth(panel, 300);

  down(panel);
  move(panel, 150);
  now = 50;
  move(panel, 100);
  now = 100;
  up(panel);

  // 1px per ms, with 200px to go. The curve starts with a slope of 2.25,
  // so 450ms starts at the same speed.
  expect(panel.style.transition).toBe(
    'transform 450ms cubic-bezier(0.32, 0.72, 0, 1), visibility 450ms',
  );
});

test('a slow release starts from rest, and a fast one is not too fast', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  setWidth(panel, 300);

  swipe(panel, [{ x: -100 }]);

  expect(panel.style.transition).toBe(
    'transform 500ms cubic-bezier(0.32, 0, 0, 1), visibility 500ms',
  );

  vi.runAllTimers();

  swipe(panel, [{ x: -100 }], { duration: 10 });

  expect(panel.style.transition).toBe(
    'transform 200ms cubic-bezier(0.1, 1, 0, 1), visibility 200ms',
  );
});

test('only the end of a long drag counts for the speed', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  // A fast start, then a long, slow drag.
  down(panel);
  move(panel, 170);
  for (let i = 1; i <= 10; i++) {
    now = i * 100;
    move(panel, 170 - i);
  }
  now = 1050;
  up(panel);

  expect(onClose).not.toHaveBeenCalled();
});

test('stays open when moving back as it is let go', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  down(panel);
  now = 200;
  move(panel, 50);
  now = 250;
  move(panel, 80);
  now = 260;
  up(panel);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(0px)');
});

test('can be caught while it springs back', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -50 }]);
  // On its way back, 40px from the start.
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    transform: 'matrix(1, 0, 0, 1, -40, 0)',
  } as CSSStyleDeclaration);

  down(panel);
  move(panel, 190);

  expect(panel.style.transform).toBe('translateX(-40px)');

  move(panel, 180);

  expect(panel.style.transform).toBe('translateX(-50px)');

  // The old animation no longer removes the styles.
  vi.runAllTimers();

  expect(panel.style.transform).toBe('translateX(-50px)');
});

test('reads where it is from a translate as well', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -50 }]);
  panel.style.transform = 'translateX(-30px)';
  down(panel);
  move(panel, 190);

  expect(panel.style.transform).toBe('translateX(-30px)');

  up(panel);
  vi.runAllTimers();

  swipe(panel, [{ x: -50 }]);
  // Back at the start: it moves on from there.
  panel.style.transform = 'none';
  down(panel);
  move(panel, 190);

  expect(panel.style.transform).toBe('translateX(0px)');

  move(panel, 180);

  expect(panel.style.transform).toBe('translateX(-10px)');
});

test('cannot be caught on its way out', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -100 }]);
  down(panel);
  move(panel, 150);

  expect(panel.style.transform).toBe('translateX(-100%)');
});

test('a drag that stays at the start just resets', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: 40 }]);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');
});

test('follows the finger and fades the overlay while dragging', () => {
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  fireEvent.pointerDown(panel, {
    pointerId: 1,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(panel, { pointerId: 1, clientX: 150, clientY: 200 });

  expect(panel.style.transform).toBe('translateX(-50px)');
  expect(panel.style.transition).toBe('none');
  expect(overlay.style.opacity).toBe('0');

  // Never moves to the right of where it started.
  fireEvent.pointerMove(panel, { pointerId: 1, clientX: 260, clientY: 200 });

  expect(panel.style.transform).toBe('translateX(0px)');
});

test('closes on a fast flick', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);

  swipe(screen.getByTestId('panel'), [{ x: -30 }], { duration: 30 });

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('springs back after a short, slow swipe', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  const overlay = screen.getByTestId('overlay');

  swipe(panel, [{ x: -50 }]);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(0px)');
  expect(overlay.style.opacity).toBe('1');

  vi.runAllTimers();

  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');
});

test('a tiny, fast move does not close', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);

  swipe(screen.getByTestId('panel'), [{ x: -12 }], { duration: 1 });

  expect(onClose).not.toHaveBeenCalled();
});

test('can be swiped from the overlay', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);

  swipe(screen.getByTestId('overlay'), [{ x: -120 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('works without an overlay', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} withOverlay={false} />);

  swipe(screen.getByTestId('panel'), [{ x: -120 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('ignores vertical moves, so the panel can scroll', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [
    { x: -2, y: 4 },
    { x: -5, y: 40 },
    { x: -120, y: 40 },
  ]);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');
});

test('does nothing when disabled or for secondary pointers', () => {
  const onClose = vi.fn();
  const { rerender } = render(<Menu onClose={onClose} enabled={false} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -120 }]);

  rerender(<Menu onClose={onClose} />);
  fireEvent.pointerDown(panel, { pointerId: 2, isPrimary: false });
  fireEvent.pointerMove(panel, { pointerId: 2, clientX: -500 });
  fireEvent.pointerUp(panel, { pointerId: 2 });

  expect(onClose).not.toHaveBeenCalled();
});

test('a mouse let go outside the panel does not drag it later', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  fireEvent.pointerDown(panel, {
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
    buttons: 1,
    clientX: 200,
    clientY: 200,
  });
  // The button is let go outside, so the panel gets no pointerup.
  fireEvent.pointerUp(document.body, { pointerId: 1, pointerType: 'mouse' });
  // Back over the panel with no button held.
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
});

test('a mouse drag with the button held still swipes', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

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
});

test('ignores other pointers during a swipe', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  fireEvent.pointerDown(panel, {
    pointerId: 1,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(panel, { pointerId: 2, clientX: 0, clientY: 200 });
  fireEvent.pointerUp(panel, { pointerId: 2 });

  expect(panel.style.transform).toBe('');

  fireEvent.pointerUp(panel, { pointerId: 1 });

  expect(onClose).not.toHaveBeenCalled();
});

test('a cancelled second pointer does not end a swipe', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  down(panel);
  move(panel, 120);
  fireEvent.pointerCancel(panel, { pointerId: 2 });

  expect(panel.style.transform).toBe('translateX(-80px)');

  move(panel, 100);

  expect(panel.style.transform).toBe('translateX(-100px)');

  up(panel);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('cancel resets the panel without closing', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -120 }], { end: 'cancel' });

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(0px)');

  // A cancel before the drag started does not stop the spring back.
  down(panel);
  fireEvent.pointerCancel(panel, { pointerId: 1 });

  expect(panel.style.transform).toBe('translateX(0px)');

  vi.runAllTimers();

  expect(panel.style.transform).toBe('');

  down(panel);
  fireEvent.pointerCancel(panel, { pointerId: 1 });

  expect(panel.style.transform).toBe('');
});

test('a swipe that ends on a link does not follow it', async () => {
  vi.useRealTimers();
  const user = userEvent.setup();
  const onLinkClick = vi.fn();
  render(<Menu onClose={vi.fn()} onLinkClick={onLinkClick} />);
  const panel = screen.getByTestId('panel');
  const link = screen.getByRole('link', { name: 'Home' });

  swipe(panel, [{ x: -50 }]);
  // The click the browser sends after the swipe. user.click would start a
  // new tap first.
  fireEvent.click(link, { detail: 1 });

  expect(onLinkClick).not.toHaveBeenCalled();

  // A normal tap still works.
  await user.click(link);

  expect(onLinkClick).toHaveBeenCalledTimes(1);
});

test('Enter on a link after a touch swipe follows it', async () => {
  vi.useRealTimers();
  const user = userEvent.setup();
  const onLinkClick = vi.fn();
  render(<Menu onClose={vi.fn()} onLinkClick={onLinkClick} />);
  const panel = screen.getByTestId('panel');
  const link = screen.getByRole('link', { name: 'Home' });

  // A touch swipe that springs back. The browser sends no click after it.
  swipe(panel, [{ x: -30 }]);

  link.focus();
  await user.keyboard('{Enter}');

  expect(onLinkClick).toHaveBeenCalledTimes(1);
});

test('a click after a cancelled swipe follows the link', () => {
  const onLinkClick = vi.fn();
  render(<Menu onClose={vi.fn()} onLinkClick={onLinkClick} />);
  const panel = screen.getByTestId('panel');
  const link = screen.getByRole('link', { name: 'Home' });

  swipe(panel, [{ x: -30 }], { end: 'cancel' });
  fireEvent.click(link, { detail: 1 });

  expect(onLinkClick).toHaveBeenCalledTimes(1);
});

test('opening again right after a swipe close removes the close styles', () => {
  const onClose = vi.fn();
  const { rerender } = render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  swipe(panel, [{ x: -120 }]);

  expect(onClose).toHaveBeenCalledTimes(1);

  rerender(<Menu onClose={onClose} enabled={false} />);

  // Still on its way out.
  expect(panel.style.transform).toBe('translateX(-100%)');

  // Opened again before the release is over.
  rerender(<Menu onClose={onClose} />);

  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');

  // The old timer does nothing when it runs.
  vi.runAllTimers();

  expect(panel.style.transform).toBe('');
});

test('turning it off during a drag ends the drag', () => {
  const onClose = vi.fn();
  const { rerender } = render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  down(panel);
  move(panel, 150);

  expect(panel.style.transform).toBe('translateX(-50px)');

  // Closed another way while the finger is still on it.
  rerender(<Menu onClose={onClose} enabled={false} />);

  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');

  move(panel, 50);
  up(panel);

  expect(panel.style.transform).toBe('');
  expect(onClose).not.toHaveBeenCalled();
});

test('turning it off during a release lets the release finish', () => {
  const onClose = vi.fn();
  const { rerender } = render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  // The spring back is running when a new touch starts.
  swipe(panel, [{ x: -30 }]);
  down(panel);
  rerender(<Menu onClose={onClose} enabled={false} />);

  expect(panel.style.transform).toBe('translateX(0px)');

  vi.runAllTimers();

  expect(panel.style.transform).toBe('');
});

test('fades the overlay even before the panel is mounted', () => {
  const onClose = vi.fn();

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

  render(<OverlayOnly />);
  const overlay = screen.getByTestId('overlay');

  fireEvent.pointerDown(overlay, {
    pointerId: 1,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(overlay, { pointerId: 1, clientX: 0, clientY: 200 });

  expect(overlay.style.opacity).toBe('0');

  fireEvent.pointerUp(overlay, { pointerId: 1 });

  expect(onClose).toHaveBeenCalledTimes(1);

  vi.runAllTimers();

  // A short swipe springs back, and can be caught again. With no panel it
  // starts from 0.
  swipe(overlay, [{ x: -30 }]);
  down(overlay);
  move(overlay, 150);

  expect(overlay.style.opacity).toBe('1');

  move(overlay, 140);

  expect(overlay.style.opacity).toBe('0');
});

test('hiding the panel during a release leaves no inline styles', () => {
  const onClose = vi.fn();
  const { rerender } = render(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  swipe(panel, [{ x: -120 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
  expect(panel.style.transform).toBe('translateX(-100%)');

  // Hiding runs the effect cleanup but keeps the DOM, so the panel must
  // not stay where the swipe left it when it is shown again.
  rerender(
    <Activity mode="hidden">
      <Menu onClose={onClose} />
    </Activity>,
  );
  vi.runAllTimers();
  rerender(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );

  expect(panel.style.transform).toBe('');
  expect(panel.style.transition).toBe('');
  expect(overlay.style.opacity).toBe('');
});

test('hiding the panel during a drag leaves no inline styles', () => {
  const onClose = vi.fn();
  const { rerender } = render(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  down(panel);
  move(panel, 150);

  expect(panel.style.transform).toBe('translateX(-50px)');

  rerender(
    <Activity mode="hidden">
      <Menu onClose={onClose} />
    </Activity>,
  );
  rerender(
    <Activity mode="visible">
      <Menu onClose={onClose} />
    </Activity>,
  );

  expect(panel.style.transform).toBe('');
  expect(overlay.style.opacity).toBe('');

  // The old drag is over, so its pointer up does nothing.
  up(panel);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');
});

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

test('can be swiped away in several directions', () => {
  const onClose = vi.fn();
  render(<Toast onClose={onClose} directions={['left', 'right', 'up']} />);
  const toast = screen.getByTestId('toast');

  swipe(toast, [{ x: 120 }]);

  expect(toast.style.transform).toBe('translateX(100%)');
  // The panel is also the overlay, so it fades as it moves.
  expect(toast.style.transition).toMatch(/^transform .+, opacity /);

  vi.runAllTimers();
  swipe(toast, [{ x: -120 }]);
  vi.runAllTimers();
  swipe(toast, [{ x: 0, y: -120 }]);

  expect(toast.style.transform).toBe('translateY(-100%)');

  expect(onClose).toHaveBeenCalledTimes(3);
});

test('moves and fades along the swiped axis', () => {
  render(<Toast onClose={vi.fn()} directions={['up']} />);
  const toast = screen.getByTestId('toast');

  fireEvent.pointerDown(toast, {
    pointerId: 1,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(toast, { pointerId: 1, clientX: 200, clientY: 150 });

  expect(toast.style.transform).toBe('translateY(-50px)');
  expect(toast.style.opacity).toBe('0');

  // It cannot be pulled the other way.
  fireEvent.pointerMove(toast, { pointerId: 1, clientX: 200, clientY: 260 });

  expect(toast.style.transform).toBe('translateY(0px)');
});

test('ignores directions that are not allowed', () => {
  const onClose = vi.fn();
  render(<Toast onClose={onClose} directions={['down']} />);
  const toast = screen.getByTestId('toast');

  swipe(toast, [{ x: 0, y: -120 }]);
  swipe(toast, [{ x: 120 }]);

  expect(onClose).not.toHaveBeenCalled();

  vi.runAllTimers();

  swipe(toast, [{ x: 0, y: 120 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('catches a panel on the axis it springs back along', () => {
  render(<Toast onClose={vi.fn()} directions={['right', 'up']} />);
  const toast = screen.getByTestId('toast');
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    transform: 'matrix(1, 0, 0, 1, 0, -20)',
  } as CSSStyleDeclaration);

  swipe(toast, [{ x: 0, y: -40 }]);
  down(toast);
  move(toast, 200, 190);

  expect(toast.style.transform).toBe('translateY(-20px)');

  now += 1000;
  up(toast);

  // A drag along the other axis starts from 0.
  swipe(toast, [{ x: 0, y: -40 }]);
  down(toast);
  move(toast, 215);

  expect(toast.style.transform).toBe('translateX(15px)');
});

test('the spring back on one axis does not stop a drag on the other', () => {
  render(<Toast onClose={vi.fn()} directions={['left', 'right', 'up']} />);
  const toast = screen.getByTestId('toast');

  // A short swipe up springs back.
  swipe(toast, [{ x: 0, y: -40 }]);

  expect(toast.style.transform).toBe('translateY(0px)');

  // A drag sideways starts before the spring back is done.
  down(toast);
  move(toast, 230);

  expect(toast.style.transform).toBe('translateX(30px)');

  // The end of the spring back must not reset the drag.
  vi.runAllTimers();

  expect(toast.style.transform).toBe('translateX(30px)');
  expect(toast.style.transition).toBe('none');

  move(toast, 240);

  expect(toast.style.transform).toBe('translateX(40px)');
});

test('the spring back stops when the panel is removed', () => {
  const { unmount } = render(<Toast onClose={vi.fn()} />);
  const toast = screen.getByTestId('toast');

  swipe(toast, [{ x: -40 }]);

  expect(vi.getTimerCount()).toBe(1);

  unmount();

  expect(vi.getTimerCount()).toBe(0);
});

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

// Returns false when the listener stopped the browser from scrolling. A
// touch move goes to the element the touch started on.
const touchMove = (element: HTMLElement) =>
  fireEvent.touchMove(element, { cancelable: true });

test('with a rubber band, moves a little the wrong way', () => {
  const onClose = vi.fn();
  render(<Sheet onClose={onClose} rubberBand />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  down(panel);
  move(panel, 200, 100);

  // 60 * (1 - 1 / (0.55 * 100 / 60 + 1))
  expect(panel.style.transform).toMatch(/^translateY\(-28\.69\d*px\)$/);
  expect(overlay.style.opacity).toBe('1');

  move(panel, 200, -800);

  expect(parseFloat(panel.style.transform.slice(11))).toBeGreaterThan(-60);

  // Even a flick that way does not close it.
  now = 10;
  up(panel);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateY(0px)');
});

test('a rubber band can be caught where it is', () => {
  render(<Sheet onClose={vi.fn()} rubberBand />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: 0, y: -100 }]);
  const before = 'matrix(1, 0, 0, 1, 0, -28.69565)';
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    transform: before,
  } as CSSStyleDeclaration);

  down(panel);
  move(panel, 200, 190);

  expect(parseFloat(panel.style.transform.slice(11))).toBeCloseTo(-28.7, 1);

  // Caught further out than a rubber band can go.
  up(panel);
  vi.mocked(window.getComputedStyle).mockReturnValue({
    transform: 'matrix(1, 0, 0, 1, 0, -80)',
  } as CSSStyleDeclaration);
  down(panel);
  move(panel, 200, 190);

  expect(parseFloat(panel.style.transform.slice(11))).toBeCloseTo(-59, 0);
});

test('is swiped from a scroll area only when it is at the top', () => {
  const onClose = vi.fn();
  render(<Sheet onClose={onClose} />);
  const panel = screen.getByTestId('panel');
  const scroller = screen.getByTestId('scroller');
  const item = screen.getByRole('button');
  setScroll(scroller, { scrollTop: 40, scrollHeight: 500, clientHeight: 200 });

  // Scrolled down: the finger scrolls it back up, and the browser does that.
  down(item);
  move(item, 200, 204);

  expect(touchMove(item)).toBe(true);

  move(item, 200, 300);

  expect(touchMove(item)).toBe(true);

  up(item);

  expect(panel.style.transform).toBe('');

  // At the top: the panel follows, and the browser does not scroll.
  setScroll(scroller, { scrollTop: 0 });
  down(item);
  move(item, 200, 204);

  expect(touchMove(item)).toBe(false);

  move(item, 200, 300);

  expect(touchMove(item)).toBe(false);
  expect(panel.style.transform).toBe('translateY(100px)');

  up(item);

  expect(onClose).toHaveBeenCalledTimes(1);

  vi.runAllTimers();

  // At the top, moving up scrolls.
  down(item);
  move(item, 200, 100);

  expect(touchMove(item)).toBe(true);
  expect(panel.style.transform).toBe('');
});

test('leaves a swipe up to a scroll area at the bottom only with a rubber band', () => {
  render(<Sheet onClose={vi.fn()} rubberBand />);
  const panel = screen.getByTestId('panel');
  const scroller = screen.getByTestId('scroller');
  const item = screen.getByRole('button');
  setScroll(scroller, { scrollTop: 300, scrollHeight: 500, clientHeight: 200 });

  down(item);
  move(item, 200, 100);

  expect(touchMove(item)).toBe(false);
  expect(panel.style.transform).toMatch(/^translateY\(-/);
});

test('leaves sideways moves to a scroll area that can scroll that way', () => {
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
  render(<Drawer />);
  const panel = screen.getByTestId('panel');
  const row = screen.getByTestId('row');
  const item = screen.getByRole('button');

  setScroll(row, { scrollLeft: 0, scrollWidth: 600, clientWidth: 300 });
  down(item);
  move(item, 150);

  expect(panel.style.transform).toBe('');

  up(item);

  setScroll(row, { scrollLeft: 300 });
  down(item);
  move(item, 150);

  expect(panel.style.transform).toBe('translateX(-50px)');
});

test('does not start on a pointer down that was handled', () => {
  render(<Sheet onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  const item = screen.getByRole('button');
  item.addEventListener('pointerdown', (e) => e.preventDefault());

  down(item);
  move(item, 200, 300);

  expect(touchMove(item)).toBe(true);
  expect(panel.style.transform).toBe('');
});

test('clears inline styles immediately on release when reduced motion is enabled', () => {
  // Not vi.spyOn: matchMedia is a vi.fn from the test setup, and restoring
  // a spy on it would remove its implementation for the tests after this.
  const original = window.matchMedia;
  window.matchMedia = (query) =>
    ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as MediaQueryList;
  try {
    const onClose = vi.fn();
    render(<Sheet onClose={onClose} />);
    const panel = screen.getByTestId('panel');

    swipe(panel, [{ x: 0, y: 200 }]);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(panel.style.transition).toBe('');
    expect(panel.style.transform).toBe('');
  } finally {
    window.matchMedia = original;
  }
});

// Dragging in a text field selects text, and dragging a slider moves it.
test('does not start on a field, an editable area or a slider', () => {
  function Drawer({ onClose }: { onClose: () => void }) {
    const panelRef = useRef<HTMLDivElement>(null);
    const handlers = useSwipeToClose({ enabled: true, onClose, panelRef });
    return (
      <div data-testid="panel" ref={panelRef} {...handlers}>
        <input aria-label="Search" />
        <textarea aria-label="Note" />
        <input type="range" aria-label="Volume" />
        <div role="slider" aria-label="Price" aria-valuenow={1} tabIndex={0}>
          <span data-testid="thumb" />
        </div>
        <div
          contentEditable
          suppressContentEditableWarning
          data-testid="editor"
        >
          <b data-testid="bold">Text</b>
          <span contentEditable={false} data-testid="locked">
            Tag
          </span>
        </div>
        <input type="checkbox" aria-label="Dark mode" />
        <input type="submit" value="Apply" />
      </div>
    );
  }
  const onClose = vi.fn();
  render(<Drawer onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  for (const element of [
    screen.getByRole('textbox', { name: 'Search' }),
    screen.getByRole('textbox', { name: 'Note' }),
    screen.getByRole('slider', { name: 'Volume' }),
    screen.getByTestId('thumb'),
    screen.getByTestId('bold'),
  ]) {
    swipe(element, [{ x: -20 }, { x: -100 }]);

    expect(panel.style.transform).toBe('');
  }

  expect(onClose).not.toHaveBeenCalled();

  // Not an editable part, or a checkbox or button, which take no drag.
  swipe(screen.getByTestId('locked'), [{ x: -20 }, { x: -100 }]);

  expect(onClose).toHaveBeenCalledTimes(1);

  vi.runAllTimers();
  swipe(screen.getByRole('checkbox'), [{ x: -20 }, { x: -100 }]);

  expect(onClose).toHaveBeenCalledTimes(2);

  vi.runAllTimers();
  swipe(screen.getByRole('button', { name: 'Apply' }), [
    { x: -20 },
    { x: -100 },
  ]);

  expect(onClose).toHaveBeenCalledTimes(3);
});

// In right-to-left text, scrollLeft is 0 at the start, on the right, and
// goes below 0 towards the end, on the left.
test('reads a sideways scroll area right to left', () => {
  function Drawer() {
    const panelRef = useRef<HTMLDivElement>(null);
    const handlers = useSwipeToClose({
      enabled: true,
      onClose: vi.fn(),
      panelRef,
      directions: ['left', 'right'],
    });
    return (
      <div data-testid="panel" ref={panelRef} dir="rtl" {...handlers}>
        <div data-testid="row" style={{ overflowX: 'auto', direction: 'rtl' }}>
          <button>Item</button>
        </div>
      </div>
    );
  }
  render(<Drawer />);
  const panel = screen.getByTestId('panel');
  const row = screen.getByTestId('row');
  const item = screen.getByRole('button');

  // At the start. The finger to the right shows more, on the left.
  setScroll(row, { scrollLeft: 0, scrollWidth: 600, clientWidth: 300 });
  down(item);
  move(item, 250);

  expect(panel.style.transform).toBe('');

  up(item);
  // The finger to the left can not scroll back past the start.
  down(item);
  move(item, 150);

  expect(panel.style.transform).toBe('translateX(-50px)');

  up(item);
  vi.runAllTimers();

  // At the end, on the left. The finger to the left scrolls back.
  setScroll(row, { scrollLeft: -300 });
  down(item);
  move(item, 150);

  expect(panel.style.transform).toBe('');

  up(item);
  down(item);
  move(item, 250);

  expect(panel.style.transform).toBe('translateX(50px)');
});

// A listener that can stop scrolling makes the browser wait for the page
// before it scrolls. Only touches on the panel need that.
test('stops the browser from scrolling only on the panel and overlay', () => {
  const addToDocument = vi.spyOn(document, 'addEventListener');
  const addToWindow = vi.spyOn(window, 'addEventListener');
  render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  const overlay = screen.getByTestId('overlay');

  for (const add of [addToDocument, addToWindow]) {
    expect(add.mock.calls.map(([type]) => type)).not.toContain('touchmove');
  }

  down(overlay);
  move(overlay, 150);

  expect(touchMove(overlay)).toBe(false);
  // Not on the rest of the page.
  expect(touchMove(document.body)).toBe(true);

  up(overlay);
  vi.runAllTimers();

  down(panel);
  move(panel, 190);

  expect(touchMove(panel)).toBe(false);
});

test('stops listening for touch moves when turned off or removed', () => {
  const { rerender, unmount } = render(<Menu onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  const remove = vi.spyOn(panel, 'removeEventListener');

  // A render that keeps the elements keeps the listener.
  rerender(<Menu onClose={vi.fn()} />);

  expect(remove).not.toHaveBeenCalled();

  rerender(<Menu onClose={vi.fn()} enabled={false} />);

  expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));

  rerender(<Menu onClose={vi.fn()} />);
  remove.mockClear();
  unmount();

  expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));
});

test('an inline onParkedChange callback does not cancel an active drag on re-render', () => {
  const onParkedChange = vi.fn();
  function StackPanel({ count }: { count: number }) {
    const panelRef = useRef<HTMLDivElement>(null);
    const handlers = useSwipeToClose({
      enabled: true,
      onClose: vi.fn(),
      panelRef,
      directions: ['right'],
      onParkedChange: (parked) => onParkedChange(parked, count),
    });
    return <div data-testid="panel" ref={panelRef} {...handlers} />;
  }
  const { rerender } = render(<StackPanel count={0} />);
  const panel = screen.getByTestId('panel');

  down(panel);
  move(panel, 250);

  expect(panel.style.transform).toBe('translateX(50px)');

  rerender(<StackPanel count={1} />);

  expect(onParkedChange).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('translateX(50px)');

  move(panel, 280);

  expect(panel.style.transform).toBe('translateX(80px)');
});

test('finishes a declined swipe when the app removed the panel', async () => {
  vi.useFakeTimers();
  const onParkedChange = vi.fn();
  function Removable() {
    const panelRef = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(true);
    const handlers = useSwipeToClose({
      enabled: true,
      // The app removes the panel and keeps the view, all in one go.
      onClose: () => {
        setShown(false);
        return Promise.reject(new Error('Kept'));
      },
      panelRef,
      directions: ['right'],
      onParkedChange,
    });
    return shown ? (
      <div
        data-testid="panel"
        ref={(element) => {
          panelRef.current = element;
          if (element) {
            Object.defineProperty(element, 'getAnimations', {
              value: () => [
                {
                  transitionProperty: 'transform',
                  finished: Promise.resolve(),
                },
              ],
            });
          }
        }}
        {...handlers}
      />
    ) : (
      <p>Removed</p>
    );
  }
  render(<Removable />);

  await act(async () =>
    swipe(screen.getByTestId('panel'), [{ x: 20 }, { x: 150 }]),
  );
  await act(async () => vi.runAllTimersAsync());

  expect(screen.getByText('Removed')).toBeInTheDocument();
  expect(onParkedChange.mock.calls).toEqual([[true], [false]]);
});

function Page({
  onClose,
  forwardOnly,
  waitForSwipe,
  winsOverScroll,
  onParkedChange,
}: {
  onClose: () => void;
  forwardOnly?: boolean;
  waitForSwipe?: boolean;
  winsOverScroll?: () => boolean;
  onParkedChange?: (parked: boolean) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const underRef = useRef<HTMLDivElement>(null);
  const handlers = useSwipeToClose({
    enabled: true,
    onClose,
    onParkedChange,
    panelRef,
    directions: ['right'],
    closeFraction: 0.5,
    forwardOnly,
    waitForSwipe,
    winsOverScroll,
    follow: (progress) => [
      [underRef.current!, { opacity: `${1 - progress}`, transform: 'none' }],
    ],
  });
  return (
    <>
      <div ref={underRef} data-testid="under" />
      <div ref={panelRef} data-testid="panel" {...handlers}>
        Page
      </div>
    </>
  );
}

test('with a fraction, a part of the size decides and not 80px', () => {
  const onClose = vi.fn();
  render(<Page onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  setWidth(panel, 400);
  swipe(panel, [{ x: 20 }, { x: 199 }]);

  expect(onClose).not.toHaveBeenCalled();

  vi.runAllTimers();
  swipe(panel, [{ x: 20 }, { x: 200 }]);

  expect(onClose).toHaveBeenCalledOnce();

  vi.runAllTimers();
  // A flick is enough.
  swipe(panel, [{ x: 20 }, { x: 60 }], { duration: 50 });

  expect(onClose).toHaveBeenCalledTimes(2);

  vi.runAllTimers();
  setWidth(panel, 0);
  swipe(panel, [{ x: 20 }, { x: 79 }]);

  expect(onClose).toHaveBeenCalledTimes(2);
});

test('followers move with the panel, on the same curve, and are cleaned up', () => {
  render(<Page onClose={vi.fn()} />);
  const panel = screen.getByTestId('panel');
  const under = screen.getByTestId('under');
  setWidth(panel, 400);
  down(panel);
  move(panel, 300);

  expect(under.style.opacity).toBe('0.75');
  expect(under.style.transition).toBe('none');

  now = 1000;
  up(panel);
  const curve = /^transform (.+)$/.exec(panel.style.transition)![1];

  expect(under.style.opacity).toBe('1');
  expect(under.style.transition).toBe(`transform ${curve}, opacity ${curve}`);

  vi.runAllTimers();

  expect(under.getAttribute('style')).toBe('');
});

test('followers go back with a panel the app kept, and stop when it is removed', async () => {
  vi.useRealTimers();
  const { unmount } = render(
    <Page onClose={vi.fn()} onParkedChange={vi.fn()} />,
  );
  const panel = screen.getByTestId('panel');
  const under = screen.getByTestId('under');
  setWidth(panel, 400);
  Object.defineProperty(panel, 'getAnimations', {
    value: () => [
      { transitionProperty: 'transform', finished: Promise.resolve() },
    ],
  });
  const opacities: string[] = [];
  new MutationObserver(() => opacities.push(under.style.opacity)).observe(
    under,
    { attributes: true },
  );
  swipe(panel, [{ x: 20 }, { x: 300 }]);

  await vi.waitFor(() => expect(under.getAttribute('style')).toBe(''));

  expect(opacities).toEqual(['0', '1', '']);

  down(panel);
  move(panel, 300);

  expect(under.style.opacity).toBe('0.75');

  unmount();

  expect(under.getAttribute('style')).toBe('');
});

test('a swipe can leave the other way and small moves to the content', () => {
  const onClose = vi.fn();
  const capture = vi.fn();
  render(<Page onClose={onClose} forwardOnly waitForSwipe />);
  const panel = screen.getByTestId('panel');
  panel.setPointerCapture = capture;
  // Sends the touch of the last move, and says if the browser can scroll.
  const canScroll = () => fireEvent.touchMove(panel, { cancelable: true });

  setWidth(panel, 100);
  down(panel);
  move(panel, 180);
  move(panel, 300);
  up(panel);

  expect(capture).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();

  down(panel);
  move(panel, 206);

  expect(canScroll()).toBe(true);

  move(panel, 206, 300);
  move(panel, 300, 300);

  expect(canScroll()).toBe(true);
  expect(panel.style.transform).toBe('');

  up(panel);
  down(panel);
  move(panel, 215);

  expect(canScroll()).toBe(false);
  expect(capture).toHaveBeenCalledOnce();
});

test.each([{ waitForSwipe: true }, { waitForSwipe: false }])(
  'a drag that goes before a scroll is taken early, but not at the first pixel, $waitForSwipe',
  ({ waitForSwipe }) => {
    render(
      <Page
        onClose={vi.fn()}
        waitForSwipe={waitForSwipe}
        winsOverScroll={() => true}
      />,
    );
    const panel = screen.getByTestId('panel');
    const canScroll = () => fireEvent.touchMove(panel, { cancelable: true });
    setWidth(panel, 400);

    // A finger that lands a bit to the side, and then scrolls down.
    down(panel);
    move(panel, 202, 201);

    expect(canScroll()).toBe(true);

    move(panel, 203, 215);

    expect(canScroll()).toBe(true);

    up(panel);
    down(panel);
    move(panel, 205);

    expect(canScroll()).toBe(false);
  },
);
