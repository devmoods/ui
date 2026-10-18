import { renderHook } from '@testing-library/react';

import { useInterval } from './useInterval';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('calls the callback on every interval', () => {
  const callback = vi.fn();
  renderHook(() => useInterval(callback, 100));

  vi.advanceTimersByTime(350);

  expect(callback).toHaveBeenCalledTimes(3);
});

test('uses the latest callback without restarting the interval', () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = renderHook(({ cb }) => useInterval(cb, 100), {
    initialProps: { cb: first },
  });

  vi.advanceTimersByTime(60);
  rerender({ cb: second });
  vi.advanceTimersByTime(40);

  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

test('restarts when the delay changes', () => {
  const callback = vi.fn();
  const { rerender } = renderHook(({ delay }) => useInterval(callback, delay), {
    initialProps: { delay: 100 },
  });

  rerender({ delay: 1000 });
  vi.advanceTimersByTime(500);

  expect(callback).not.toHaveBeenCalled();
});

test('a null delay pauses the interval', () => {
  const callback = vi.fn();
  // The type says number, but null is the documented way to pause.
  renderHook(() => useInterval(callback, null as unknown as number));

  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});

test('stops on unmount', () => {
  const callback = vi.fn();
  const { unmount } = renderHook(() => useInterval(callback, 100));

  unmount();
  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});
