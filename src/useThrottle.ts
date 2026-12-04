import { useEffect, useRef, useState } from 'react';

export function useThrottle<T>(value: T, limit: number) {
  const [throttledValue, setThrottledValue] = useState(value);
  // eslint-disable-next-line react-hooks/purity
  const lastRan = useRef(Date.now());

  useEffect(() => {
    // The timer is the only check. Timers can fire a little before
    // Date.now() says the time is up, and checking again here would drop
    // the update with nothing left to retry it.
    const timeoutId = setTimeout(
      () => {
        setThrottledValue(value);
        lastRan.current = Date.now();
      },
      Math.max(0, limit - (Date.now() - lastRan.current)),
    );

    return () => {
      clearTimeout(timeoutId);
    };
  }, [value, limit]);

  return throttledValue;
}
