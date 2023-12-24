import { useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

export function usePrevious<T>(value: T) {
  const ref = useRef<T>();

  useSafeLayoutEffect(() => {
    ref.current = value;
  }, [value]);

  return ref.current;
}
