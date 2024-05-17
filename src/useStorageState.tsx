import { useEffect, useState } from 'react';

import { canUseDOM } from './dom';

export function useStorageState<T>(key: string, defaultValue: T) {
  const getInitialState = (): T => {
    if (!canUseDOM) {
      return defaultValue;
    }

    try {
      const initialValue = JSON.parse(
        window.localStorage.getItem(key) || 'null',
      );
      return initialValue ?? defaultValue;
    } catch (error) {
      return defaultValue;
    }
  };

  const [value, setValue] = useState<T>(getInitialState);

  useEffect(() => {
    if (!canUseDOM) {
      return;
    }

    try {
      if (value !== undefined) {
        window.localStorage.setItem(key, JSON.stringify(value));
      } else {
        window.localStorage.removeItem(key);
      }
    } catch (error) {
      // empty block
    }
  }, [key, value]);

  return [value, setValue] as const;
}
