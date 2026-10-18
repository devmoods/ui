import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useRef } from 'react';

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
});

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

  swipe(panel, [{ x: -20 }, { x: -100 }]);

  expect(onClose).toHaveBeenCalledTimes(1);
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

  swipe(panel, [{ x: -50 }]);

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');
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

test('cancel resets the panel without closing', () => {
  const onClose = vi.fn();
  render(<Menu onClose={onClose} />);
  const panel = screen.getByTestId('panel');

  swipe(panel, [{ x: -120 }], { end: 'cancel' });

  expect(onClose).not.toHaveBeenCalled();
  expect(panel.style.transform).toBe('');
});

test('a swipe that ends on a link does not follow it', async () => {
  const user = userEvent.setup();
  const onLinkClick = vi.fn();
  render(<Menu onClose={vi.fn()} onLinkClick={onLinkClick} />);
  const panel = screen.getByTestId('panel');
  const link = screen.getByRole('link', { name: 'Home' });

  swipe(panel, [{ x: -50 }]);
  // The click the browser sends after the swipe. user.click would start a
  // new tap first.
  fireEvent.click(link);
  expect(onLinkClick).not.toHaveBeenCalled();

  // A normal tap still works.
  await user.click(link);
  expect(onLinkClick).toHaveBeenCalledTimes(1);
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
  swipe(toast, [{ x: -120 }]);
  swipe(toast, [{ x: 0, y: -120 }]);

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

  swipe(toast, [{ x: 0, y: 120 }]);
  expect(onClose).toHaveBeenCalledTimes(1);
});
