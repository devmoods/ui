import { act, fireEvent, render, screen } from '@testing-library/react';

import { Toast, ToastProvider, useToast } from './Toast';

function renderToast(duration = 1000) {
  const onClose = vi.fn();
  render(
    <Toast
      title="Saved"
      description="Your changes are saved"
      duration={duration}
      onClose={onClose}
    />,
  );
  const alert = screen.getByText('Saved');
  // The element with the swipe and pause handlers.
  const swipeArea = alert.closest('[style*="touch-action"]') as HTMLElement;
  // The element that fades out.
  const fader = swipeArea.parentElement!;
  return { onClose, swipeArea, fader };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('<Toast /> fades out and closes after the duration', () => {
  const { onClose, fader } = renderToast();

  act(() => vi.advanceTimersByTime(1000));
  expect(fader.style.opacity).toBe('0');

  fireEvent.transitionEnd(fader);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> can be closed with the close button', () => {
  const { onClose, fader } = renderToast();

  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(fader.style.opacity).toBe('0');

  fireEvent.transitionEnd(fader);
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<Toast /> only closes on the end of the fade out', () => {
  const { onClose, fader } = renderToast();

  fireEvent.transitionEnd(fader);
  expect(onClose).not.toHaveBeenCalled();
});

test.each([
  ['hovered', 'mouseEnter', 'mouseLeave'],
  ['pressed', 'pointerDown', 'pointerUp'],
  ['pressed and cancelled', 'pointerDown', 'pointerCancel'],
  ['focused', 'focus', 'blur'],
] as const)('<Toast /> stays while %s', (_, start, end) => {
  const { swipeArea, fader } = renderToast();

  fireEvent[start](swipeArea, { pointerId: 1, isPrimary: true });
  act(() => vi.advanceTimersByTime(5000));
  expect(fader.style.opacity).toBe('1');

  fireEvent[end](swipeArea, { pointerId: 1 });
  act(() => vi.advanceTimersByTime(1000));
  expect(fader.style.opacity).toBe('0');
});

test('<Toast /> can be swiped away', () => {
  const { onClose, swipeArea } = renderToast();

  fireEvent.pointerDown(swipeArea, {
    pointerId: 1,
    isPrimary: true,
    clientX: 100,
    clientY: 100,
  });
  fireEvent.pointerMove(swipeArea, {
    pointerId: 1,
    clientX: 250,
    clientY: 100,
  });
  expect(swipeArea.style.transform).toBe('translateX(150px)');

  fireEvent.pointerUp(swipeArea, { pointerId: 1 });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('<ToastProvider /> shows toasts from useToast', () => {
  function App() {
    const toast = useToast();
    return (
      <button
        type="button"
        onClick={() => toast({ title: 'Hello', description: 'World' })}
      >
        Show
      </button>
    );
  }

  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
  expect(screen.getByText('Hello')).toBeInTheDocument();
});
