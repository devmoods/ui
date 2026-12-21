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
  renderHook(() => useInterval(callback, null));

  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});

test.each([NaN, Infinity, -Infinity])(
  'a %s delay pauses the interval',
  (delay) => {
    const callback = vi.fn();
    renderHook(() => useInterval(callback, delay));

    vi.advanceTimersByTime(1000);

    expect(callback).not.toHaveBeenCalled();
  },
);

test('resumes when the delay goes from null to a number', () => {
  const callback = vi.fn();
  const { rerender } = renderHook(
    ({ delay }: { delay: number | null }) => useInterval(callback, delay),
    { initialProps: { delay: null as number | null } },
  );

  vi.advanceTimersByTime(500);
  rerender({ delay: 100 });
  vi.advanceTimersByTime(250);

  expect(callback).toHaveBeenCalledTimes(2);
});

const MAX_DELAY = 2 ** 31 - 1;

test('a delay longer than setInterval allows waits the full time', () => {
  const callback = vi.fn();
  const delay = MAX_DELAY * 2 + 10;
  renderHook(() => useInterval(callback, delay));

  vi.advanceTimersByTime(delay - 1);

  expect(callback).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1);

  expect(callback).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(delay - 1);

  expect(callback).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(1);

  expect(callback).toHaveBeenCalledTimes(2);
});

test('a long delay stops on unmount', () => {
  const callback = vi.fn();
  const { unmount } = renderHook(() => useInterval(callback, MAX_DELAY + 1));

  vi.advanceTimersByTime(MAX_DELAY);
  unmount();
  vi.advanceTimersByTime(MAX_DELAY * 2);

  expect(callback).not.toHaveBeenCalled();
});

test('a long delay stops when the callback unmounts', () => {
  let unmount = () => {};
  const callback = vi.fn(() => unmount());
  ({ unmount } = renderHook(() => useInterval(callback, MAX_DELAY + 1)));

  vi.advanceTimersByTime(MAX_DELAY + 1);

  expect(callback).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(MAX_DELAY * 4);

  expect(callback).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

test('stops on unmount', () => {
  const callback = vi.fn();
  const { unmount } = renderHook(() => useInterval(callback, 100));

  unmount();
  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});
