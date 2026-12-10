import { renderHook } from '@testing-library/react';

import { useInterval } from './useInterval';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('calls the latest callback on every interval, restarts on delay change, and stops on unmount', () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender, unmount } = renderHook(
    ({ cb, delay }) => useInterval(cb, delay),
    { initialProps: { cb: first, delay: 100 } },
  );

  // Uses the latest callback without restarting the interval.
  vi.advanceTimersByTime(60);
  rerender({ cb: second, delay: 100 });
  vi.advanceTimersByTime(40);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);

  // Keeps firing on every interval.
  vi.advanceTimersByTime(250);
  expect(second).toHaveBeenCalledTimes(3);

  // Restarts when the delay changes.
  rerender({ cb: second, delay: 1000 });
  vi.advanceTimersByTime(500);
  expect(second).toHaveBeenCalledTimes(3);

  // Stops on unmount.
  unmount();
  vi.advanceTimersByTime(2000);
  expect(second).toHaveBeenCalledTimes(3);
});

test('pauses for null or non-finite delays and resumes when given a finite delay', () => {
  for (const delay of [null, NaN, Infinity, -Infinity] as const) {
    const callback = vi.fn();
    const { unmount } = renderHook(() => useInterval(callback, delay));

    vi.advanceTimersByTime(1000);
    expect(
      callback,
      `expected pause for delay=${String(delay)}`,
    ).not.toHaveBeenCalled();
    unmount();
  }

  const callback = vi.fn();
  const { rerender, unmount } = renderHook(
    ({ delay }: { delay: number | null }) => useInterval(callback, delay),
    { initialProps: { delay: null as number | null } },
  );

  vi.advanceTimersByTime(500);
  rerender({ delay: 100 });
  vi.advanceTimersByTime(250);
  expect(callback).toHaveBeenCalledTimes(2);
  unmount();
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

test('a long delay stops on unmount, including when the callback unmounts', () => {
  const callback = vi.fn();
  const first = renderHook(() => useInterval(callback, MAX_DELAY + 1));

  vi.advanceTimersByTime(MAX_DELAY);
  first.unmount();
  vi.advanceTimersByTime(MAX_DELAY * 2);
  expect(callback).not.toHaveBeenCalled();

  let unmountSelf = () => {};
  const selfUnmounting = vi.fn(() => unmountSelf());
  ({ unmount: unmountSelf } = renderHook(() =>
    useInterval(selfUnmounting, MAX_DELAY + 1),
  ));

  vi.advanceTimersByTime(MAX_DELAY + 1);
  expect(selfUnmounting).toHaveBeenCalledTimes(1);

  vi.advanceTimersByTime(MAX_DELAY * 4);
  expect(selfUnmounting).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
