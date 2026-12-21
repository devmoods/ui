import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useThrottle } from './useThrottle';

// Timers and the wall clock are separate here, so a test can make a timer
// fire a little before Date.now() says the time is up.
let now = 0;

beforeEach(() => {
  now = 1000;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function advance(ms: number, clockMs = ms) {
  now += clockMs;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('useThrottle', () => {
  it('returns the first value at once', () => {
    const { result } = renderHook(() => useThrottle('a', 100));

    expect(result.current).toBe('a');
  });

  it('updates to the latest value when the limit has passed', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    rerender({ value: 'ab' });
    advance(40);
    rerender({ value: 'abc' });
    advance(40);

    expect(result.current).toBe('a');

    advance(20);

    expect(result.current).toBe('abc');
  });

  it('still updates when the timer fires before Date.now() reaches the limit', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    rerender({ value: 'b' });
    // The timer runs after 100ms, but the wall clock only moved 99ms.
    advance(100, 99);

    expect(result.current).toBe('b');
  });

  it('does not delay the first change after an idle mount', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    advance(150);
    rerender({ value: 'b' });
    advance(0);

    expect(result.current).toBe('b');
  });

  it('updates at once when the limit passed long ago', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    advance(500);
    rerender({ value: 'b' });
    advance(0);

    expect(result.current).toBe('b');
  });

  it('waits a full limit after the last update', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    rerender({ value: 'b' });
    advance(100);

    expect(result.current).toBe('b');

    rerender({ value: 'c' });
    advance(99);

    expect(result.current).toBe('b');

    advance(1);

    expect(result.current).toBe('c');
  });

  it.each([Infinity, -Infinity, NaN])(
    'keeps the value when the limit is %s',
    (limit) => {
      const { result, rerender } = renderHook(
        ({ value }) => useThrottle(value, limit),
        {
          initialProps: { value: 'a' },
        },
      );

      rerender({ value: 'b' });
      advance(1);

      expect(result.current).toBe('a');
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it.each([2 ** 31, 2 ** 32 + 5])(
    'waits the full limit when it is longer than setTimeout allows (%s)',
    (limit) => {
      const { result, rerender } = renderHook(
        ({ value }) => useThrottle(value, limit),
        {
          initialProps: { value: 'a' },
        },
      );

      rerender({ value: 'b' });
      advance(1);

      expect(result.current).toBe('a');

      advance(limit - 2);

      expect(result.current).toBe('a');

      advance(1);

      expect(result.current).toBe('b');
    },
  );

  it('clears the timer on unmount', () => {
    const { rerender, unmount } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: 'a' },
      },
    );

    rerender({ value: 'b' });
    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a function value without calling it', () => {
    const first = vi.fn(() => 'first result');
    const second = vi.fn(() => 'second result');
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      {
        initialProps: { value: first as () => string },
      },
    );

    expect(result.current).toBe(first);

    rerender({ value: second });
    advance(100);

    expect(result.current).toBe(second);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });
});
