import { useEffect, useRef, useState } from 'react';

export function useThrottle<T>(value: T, limit: number) {
  const [throttledValue, setThrottledValue] = useState(value);
  // eslint-disable-next-line react-hooks/purity
  const lastRan = useRef(Date.now());

  useEffect(() => {
    const timeoutId = setTimeout(
      () => {
        if (Date.now() - lastRan.current >= limit) {
          setThrottledValue(value);
          lastRan.current = Date.now();
        }
      },
      limit - (Date.now() - lastRan.current),
    );

    return () => {
      clearTimeout(timeoutId);
    };
  }, [value, limit]);

  return throttledValue;
}
