import { useEffect, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

export function useTimeout(callback: () => void, delay: number | null) {
  const savedCallback = useRef(callback);

  useSafeLayoutEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!delay && delay !== 0) {
      return;
    }

    const id = setTimeout(() => savedCallback.current(), delay);

    return () => clearTimeout(id);
  }, [delay]);
}
