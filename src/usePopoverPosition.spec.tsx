import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';

import { usePopoverPosition } from './usePopoverPosition';

const rect = (r: Partial<DOMRect>) =>
  ({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: 0,
    height: 0,
    ...r,
  }) as DOMRect;

let anchorRect = rect({});
let popoverRect = rect({});

beforeEach(() => {
  anchorRect = rect({ top: 100, bottom: 140, left: 50, width: 200 });
  popoverRect = rect({ width: 300, height: 300 });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      return this.dataset.testid === 'popover' ? popoverRect : anchorRect;
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Example({
  open = true,
  matchWidth,
}: {
  open?: boolean;
  matchWidth?: boolean;
}) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  usePopoverPosition(open, anchorRef, popoverRef, { matchWidth });
  return (
    <>
      <button ref={anchorRef}>Anchor</button>
      {open && <div ref={popoverRef} data-testid="popover" />}
    </>
  );
}

const nextFrame = () =>
  act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

// jsdom's window is 1024 x 768.

test('places the popover below the anchor', () => {
  render(<Example />);

  const popover = screen.getByTestId('popover');

  expect(popover.style.top).toBe('144px');
  expect(popover.style.left).toBe('50px');
  expect(popover.style.width).toBe('');
});

test('places the popover above the anchor when there is more room there', () => {
  anchorRect = rect({ top: 600, bottom: 640, left: 50 });
  render(<Example />);

  expect(screen.getByTestId('popover').style.top).toBe('296px');
});

test('keeps the popover inside the window', () => {
  anchorRect = rect({ top: 400, bottom: 440, left: 900 });
  popoverRect = rect({ width: 300, height: 500 });
  render(<Example />);

  const popover = screen.getByTestId('popover');

  // No room below or above, so it stays at the top edge.
  expect(popover.style.top).toBe('4px');
  expect(popover.style.left).toBe('720px');
});

test('keeps the popover inside the left edge of the window', () => {
  anchorRect = rect({ top: 100, bottom: 140, left: -50, width: 200 });
  render(<Example />);

  expect(screen.getByTestId('popover').style.left).toBe('4px');
});

test('can match the width of the anchor', () => {
  render(<Example matchWidth />);

  expect(screen.getByTestId('popover').style.width).toBe('200px');
});

test('moves with scroll and resize, once per frame', async () => {
  render(<Example />);
  const popover = screen.getByTestId('popover');
  const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
  measure.mockClear();

  anchorRect = rect({ top: 50, bottom: 90, left: 50 });
  for (let i = 0; i < 20; i++) {
    fireEvent.scroll(window);
  }

  expect(measure).not.toHaveBeenCalled();

  await nextFrame();

  expect(measure).toHaveBeenCalledTimes(2);
  expect(popover.style.top).toBe('94px');

  anchorRect = rect({ top: 10, bottom: 50, left: 50 });
  fireEvent(window, new Event('resize'));
  await nextFrame();

  expect(popover.style.top).toBe('54px');
});

test('stops when closed', async () => {
  const { rerender } = render(<Example />);
  const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);

  fireEvent.scroll(window);
  rerender(<Example open={false} />);
  measure.mockClear();
  fireEvent.scroll(window);
  await nextFrame();

  expect(measure).not.toHaveBeenCalled();
});

test('ignores a frame that comes after the popover is gone', async () => {
  const listeners: EventListener[] = [];
  const addEventListener = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation(
    (type, listener, options) => {
      if (type === 'scroll') {
        listeners.push(listener as EventListener);
      }
      addEventListener(type, listener, options);
    },
  );
  const { rerender } = render(<Example />);
  rerender(<Example open={false} />);
  const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
  measure.mockClear();

  // A scroll event that was already on its way when the popover closed.
  listeners[0](new Event('scroll'));
  await nextFrame();

  expect(measure).not.toHaveBeenCalled();
});
