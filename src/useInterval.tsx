import { useEffect, useRef } from 'react';

type Callback = () => void;

// The longest delay setInterval takes. A longer one fires every 1ms.
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Calls `callback` every `delay` ms. `null`, `NaN` or an infinite delay
 * pauses it. Delays longer than setInterval allows (about 24.8 days) still
 * wait the full time.
 *
 * https://overreacted.io/making-setinterval-declarative-with-react-hooks/
 */
export function useInterval(callback: Callback, delay: number | null) {
  const savedCallback = useRef<Callback | undefined>(undefined);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay == null || !Number.isFinite(delay)) {
      return;
    }

    function tick() {
      savedCallback.current?.();
    }

    if (delay <= MAX_DELAY) {
      const id = setInterval(tick, delay);
      return () => clearInterval(id);
    }

    let id: ReturnType<typeof setTimeout>;
    let remaining = delay;
    const schedule = () => {
      const wait = Math.min(remaining, MAX_DELAY);
      remaining -= wait;
      id = setTimeout(() => {
        if (remaining > 0) {
          schedule();
          return;
        }
        // Schedule the next round before the callback, so a cleanup
        // that runs during the callback clears the right timer.
        remaining = delay;
        schedule();
        tick();
      }, wait);
    };
    schedule();

    return () => clearTimeout(id);
  }, [delay]);
}
