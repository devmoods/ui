import { renderHook } from '@testing-library/react';

import { useTimeout } from './useTimeout';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('calls the callback once after the delay', () => {
  const callback = vi.fn();
  renderHook(() => useTimeout(callback, 100));

  vi.advanceTimersByTime(99);

  expect(callback).not.toHaveBeenCalled();

  vi.advanceTimersByTime(500);

  expect(callback).toHaveBeenCalledTimes(1);
});

test('a delay of 0 still runs', () => {
  const callback = vi.fn();
  renderHook(() => useTimeout(callback, 0));

  vi.advanceTimersByTime(0);

  expect(callback).toHaveBeenCalledTimes(1);
});

test('a null delay does nothing', () => {
  const callback = vi.fn();
  renderHook(() => useTimeout(callback, null));

  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});

test('uses the latest callback', () => {
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = renderHook(({ cb }) => useTimeout(cb, 100), {
    initialProps: { cb: first },
  });

  rerender({ cb: second });
  vi.advanceTimersByTime(100);

  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});

test('is cancelled on unmount', () => {
  const callback = vi.fn();
  const { unmount } = renderHook(() => useTimeout(callback, 100));

  unmount();
  vi.advanceTimersByTime(1000);

  expect(callback).not.toHaveBeenCalled();
});

test('an Infinity or -Infinity delay never runs', () => {
  const callback = vi.fn();
  renderHook(() => useTimeout(callback, Infinity));
  renderHook(() => useTimeout(callback, -Infinity));

  vi.advanceTimersByTime(2 ** 32);

  expect(callback).not.toHaveBeenCalled();
});

test('a delay longer than setTimeout allows runs after the full delay', () => {
  const callback = vi.fn();
  const delay = 2 ** 31 + 1000;
  renderHook(() => useTimeout(callback, delay));

  vi.advanceTimersByTime(delay - 1);

  expect(callback).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1);

  expect(callback).toHaveBeenCalledTimes(1);
});

test('a delay longer than setTimeout allows is cancelled on unmount', () => {
  const callback = vi.fn();
  const { unmount } = renderHook(() => useTimeout(callback, 2 ** 31 + 1000));

  vi.advanceTimersByTime(2 ** 31);
  unmount();
  vi.advanceTimersByTime(2 ** 31);

  expect(callback).not.toHaveBeenCalled();
});
