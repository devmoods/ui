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

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== key || e.storageArea !== window.localStorage) {
        return;
      }

      try {
        if (e.newValue != null) {
          setValue(JSON.parse(e.newValue) as T);
        }
      } catch (error) {}
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [key]);

  return [value, setValue] as const;
}
