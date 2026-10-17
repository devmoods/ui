import {
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { canUseDOM } from './dom';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// `null` means nothing is stored, so the default value is used.
type Entry<T> = { value: T } | null;

interface State<T> {
  key: string;
  entry: Entry<T>;
  // Only values set by the user are written to storage. A value read from
  // storage, or the default, is not.
  setByUser: boolean;
}

function readEntry<T>(key: string): Entry<T> {
  if (!canUseDOM) {
    return null;
  }
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || 'null');
    return value == null ? null : { value };
  } catch {
    return null;
  }
}

/**
 * Like `useState`, but the value is kept in localStorage and synced between
 * tabs. Until the user sets a value, the current `defaultValue` is used, so a
 * default that changes over time is followed.
 */
export function useStorageState<T>(key: string, defaultValue: T) {
  const [state, setState] = useState<State<T>>(() => ({
    key,
    entry: readEntry(key),
    setByUser: false,
  }));

  // A new key has its own stored value. Read it instead of keeping the old
  // one, which would otherwise be written to the new key.
  let entry = state.entry;
  if (state.key !== key) {
    entry = readEntry(key);
    setState({ key, entry, setByUser: false });
  }

  const value = entry ? entry.value : defaultValue;

  // Like the setter from useState, `setValue` keeps the same identity. It
  // reads the latest default from a ref.
  const defaultValueRef = useRef(defaultValue);
  useSafeLayoutEffect(() => {
    defaultValueRef.current = defaultValue;
  }, [defaultValue]);

  const setValue = useCallback((action: SetStateAction<T>) => {
    setState((prev) => {
      const prevValue = prev.entry ? prev.entry.value : defaultValueRef.current;
      const nextValue =
        typeof action === 'function'
          ? (action as (prevState: T) => T)(prevValue)
          : action;
      return { key: prev.key, entry: { value: nextValue }, setByUser: true };
    });
  }, []);

  useEffect(() => {
    if (!canUseDOM || !state.setByUser) {
      return;
    }

    try {
      const storedValue = state.entry?.value;
      if (storedValue !== undefined) {
        window.localStorage.setItem(state.key, JSON.stringify(storedValue));
      } else {
        window.localStorage.removeItem(state.key);
      }
    } catch {
      // Storage can be full or blocked. The value still works in memory.
    }
  }, [state]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== key || e.storageArea !== window.localStorage) {
        return;
      }

      try {
        // Removed in another tab: go back to the default.
        const nextEntry: Entry<T> =
          e.newValue == null ? null : { value: JSON.parse(e.newValue) as T };
        setState({ key, entry: nextEntry, setByUser: false });
      } catch {}
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [key]);

  return [value, setValue] as const;
}
