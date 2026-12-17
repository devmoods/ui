import { useEffect, useState } from 'react';

import { setLongTimeout } from './setLongTimeout';

/**
 * Returns `value` once it has stayed the same for `delay` ms. Each change
 * starts the wait again, and so does a new `delay`. A `delay` of 0 or less
 * updates on the next timer. A `NaN` or infinite delay keeps the current
 * value. Delays longer than setTimeout allows (about 24.8 days) still wait
 * the full time.
 */
export function useDebounce<T>(value: T, delay: number) {
  // The lazy and updater forms, so a function value is kept, not called.
  const [debouncedValue, setDebouncedValue] = useState(() => value);

  useEffect(() => {
    if (Object.is(value, debouncedValue) || !Number.isFinite(delay)) {
      return;
    }

    return setLongTimeout(() => {
      setDebouncedValue(() => value);
    }, delay);
  }, [value, debouncedValue, delay]);

  return debouncedValue;
}
