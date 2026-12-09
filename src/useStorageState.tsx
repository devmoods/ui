import {
  type SetStateAction,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';

import { canUseDOM } from './dom';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// Values that could not be written to storage, because it is full or
// blocked. They still work in memory for this tab.
const memory = new Map<string, string | null>();

// The `storage` event only fires in other tabs, so changes in this tab are
// sent to the hooks here.
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  const handleStorage = (e: StorageEvent) => {
    // Reading `window.localStorage` throws where storage is blocked, like
    // in a sandboxed iframe. Then this hook does not use it either.
    let isLocalStorage: boolean;
    try {
      isLocalStorage = e.storageArea === window.localStorage;
    } catch {
      return;
    }
    if (!isLocalStorage) {
      return;
    }
    // A change from another tab is newer than a value kept in memory. A
    // `null` key means the whole storage was cleared.
    if (e.key == null) {
      memory.clear();
    } else {
      memory.delete(e.key);
    }
    onChange();
  };
  listeners.add(onChange);
  window.addEventListener('storage', handleStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', handleStorage);
  };
}

// The raw JSON string is the snapshot. Strings are compared by value, so
// the snapshot stays the same until the stored value changes.
function readRaw(key: string): string | null {
  if (!canUseDOM) {
    return null;
  }
  if (memory.has(key)) {
    return memory.get(key)!;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, raw: string | null) {
  try {
    if (raw == null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, raw);
    }
    memory.delete(key);
  } catch {
    memory.set(key, raw);
  }
  for (const listener of listeners) {
    listener();
  }
}

// The server cannot know what is stored, so it renders the default. During
// hydration the browser starts from the same, and reads storage right after.
const getServerSnapshot = () => null;

// `null` means nothing is stored, so the default value is used.
function parse<T>(raw: string | null): { value: T } | null {
  if (raw == null) {
    return null;
  }
  try {
    return { value: JSON.parse(raw) as T };
  } catch {
    return null;
  }
}

/**
 * Like `useState`, but the value is kept in localStorage and synced between
 * tabs. Until the user sets a value, the current `defaultValue` is used, so a
 * default that changes over time is followed.
 *
 * Values must be JSON: a `Date` comes back as a string, and a value that
 * cannot be turned into JSON (a `BigInt` or a circular object) throws.
 * Updates are applied at once, also inside `startTransition`.
 *
 * The server does not know the stored value. It renders the default, and the
 * stored value is used right after hydration.
 */
export function useStorageState<T>(key: string, defaultValue: T) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    getServerSnapshot,
  );
  const entry = useMemo(() => parse<T>(raw), [raw]);
  const value = entry ? entry.value : defaultValue;

  // Like the setter from useState, `setValue` keeps the same identity. It
  // reads the latest key and default from refs.
  const latest = useRef({ key, defaultValue });
  useSafeLayoutEffect(() => {
    latest.current = { key, defaultValue };
  }, [key, defaultValue]);

  const setValue = useCallback((action: SetStateAction<T>) => {
    // Only values set by the user are stored. Outside the browser there is
    // no storage, and memory would be shared between requests.
    if (!canUseDOM) {
      return;
    }
    const current = latest.current;
    const prev = parse<T>(readRaw(current.key));
    const prevValue = prev ? prev.value : current.defaultValue;
    const nextValue =
      typeof action === 'function'
        ? (action as (prevState: T) => T)(prevValue)
        : action;
    // `undefined` is not JSON. It removes the stored value.
    writeRaw(
      current.key,
      nextValue === undefined ? null : JSON.stringify(nextValue),
    );
  }, []);

  return [value, setValue] as const;
}
