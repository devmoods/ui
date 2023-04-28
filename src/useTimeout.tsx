import * as React from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

export function useTimeout(callback: () => void, delay: number | null) {
  const savedCallback = React.useRef(callback);

  useSafeLayoutEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  React.useEffect(() => {
    if (!delay && delay !== 0) {
      return;
    }

    const id = setTimeout(() => savedCallback.current(), delay);

    return () => clearTimeout(id);
  }, [delay]);
}
