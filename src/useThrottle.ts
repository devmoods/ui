import { useEffect, useRef, useState } from 'react';

// The longest delay setTimeout takes. A longer one fires after about 1ms.
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Returns `value`, updated at most once every `limit` ms. A `NaN` or
 * infinite limit keeps the current value. Limits longer than setTimeout
 * allows (about 24.8 days) still wait the full time.
 */
export function useThrottle<T>(value: T, limit: number) {
  // The lazy and updater forms, so a function value is kept, not called.
  const [throttledValue, setThrottledValue] = useState(() => value);
  // eslint-disable-next-line react-hooks/purity
  const lastRan = useRef(Date.now());

  useEffect(() => {
    if (Object.is(value, throttledValue) || !Number.isFinite(limit)) {
      return;
    }

    // The timers are the only check. Timers can fire a little before
    // Date.now() says the time is up, and checking the clock again here
    // would drop the update with nothing left to retry it.
    let remaining = Math.max(0, limit - (Date.now() - lastRan.current));
    let timeoutId: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const wait = Math.min(remaining, MAX_DELAY);
      remaining -= wait;
      timeoutId = setTimeout(() => {
        if (remaining > 0) {
          schedule();
          return;
        }
        setThrottledValue(() => value);
        lastRan.current = Date.now();
      }, wait);
    };
    schedule();

    return () => {
      clearTimeout(timeoutId);
    };
  }, [value, throttledValue, limit]);

  return throttledValue;
}
