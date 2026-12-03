import { useEffect, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// The longest delay setTimeout takes. A longer one fires at once.
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Calls `callback` after `delay` ms. `null` or `Infinity` means never.
 * Delays longer than setTimeout allows (about 24.8 days) still wait the
 * full time.
 */
export function useTimeout(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);

  useSafeLayoutEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay == null || Number.isNaN(delay) || delay === Infinity) {
      return;
    }

    let id: ReturnType<typeof setTimeout>;
    let remaining = delay;
    const schedule = () => {
      const wait = Math.min(remaining, MAX_DELAY);
      remaining -= wait;
      id = setTimeout(
        () => (remaining > 0 ? schedule() : savedCallback.current()),
        wait,
      );
    };
    schedule();

    return () => clearTimeout(id);
  }, [delay]);
}
