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
  it('returns the initial value and throttles subsequent updates by the full limit', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useThrottle(value, 100),
      { initialProps: { value: 'a' } },
    );
    expect(result.current).toBe('a');

    // Coalesces rapid updates until the limit elapses.
    rerender({ value: 'ab' });
    advance(40);
    rerender({ value: 'abc' });
    advance(40);
    expect(result.current).toBe('a');

    advance(20);
    expect(result.current).toBe('abc');

    // Waits a full limit after the last update.
    rerender({ value: 'abcd' });
    advance(99);
    expect(result.current).toBe('abc');
    advance(1);
    expect(result.current).toBe('abcd');
  });

  it('updates immediately after an idle period or when the timer fires before Date.now() catches up', () => {
    // Timer runs after 100ms, while the wall clock only moved 99ms.
    const skew = renderHook(({ value }) => useThrottle(value, 100), {
      initialProps: { value: 'a' },
    });
    skew.rerender({ value: 'b' });
    advance(100, 99);
    expect(skew.result.current).toBe('b');
    skew.unmount();

    // First change after an idle mount or long-elapsed limit updates at once.
    for (const idleMs of [150, 500]) {
      const idle = renderHook(({ value }) => useThrottle(value, 100), {
        initialProps: { value: 'a' },
      });
      advance(idleMs);
      idle.rerender({ value: 'b' });
      advance(0);
      expect(
        idle.result.current,
        `expected immediate update after ${idleMs}ms idle`,
      ).toBe('b');
      idle.unmount();
    }
  });

  it('keeps the initial value without scheduling timers for non-finite limits', () => {
    for (const limit of [Infinity, -Infinity, NaN]) {
      const { result, rerender, unmount } = renderHook(
        ({ value }) => useThrottle(value, limit),
        { initialProps: { value: 'a' } },
      );

      rerender({ value: 'b' });
      advance(1);
      expect(result.current, `limit=${String(limit)}`).toBe('a');
      expect(vi.getTimerCount(), `timer count for limit=${String(limit)}`).toBe(
        0,
      );
      unmount();
    }
  });

  it('waits the full limit when it is longer than setTimeout allows', () => {
    for (const limit of [2 ** 31, 2 ** 32 + 5]) {
      const { result, rerender, unmount } = renderHook(
        ({ value }) => useThrottle(value, limit),
        { initialProps: { value: 'a' } },
      );

      rerender({ value: 'b' });
      advance(1);
      expect(result.current, `after 1ms for limit=${limit}`).toBe('a');

      advance(limit - 2);
      expect(result.current, `before end for limit=${limit}`).toBe('a');

      advance(1);
      expect(result.current, `at end for limit=${limit}`).toBe('b');
      unmount();
    }
  });

  it('clears the timer on unmount', () => {
    const { rerender, unmount } = renderHook(
      ({ value }) => useThrottle(value, 100),
      { initialProps: { value: 'a' } },
    );

    rerender({ value: 'b' });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
