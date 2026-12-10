import { useMemo, useSyncExternalStore } from 'react';

import { canUseDOM } from './dom';
import { toArray } from './utils';

const createStore = (queries: string[]) => {
  // The server cannot know the screen, so it renders as if every query
  // matches. During hydration the client must start from the same values,
  // and switches to the real ones right after.
  const serverResults = queries.map(() => true);
  let results: boolean[] = canUseDOM
    ? queries.map((query) => window.matchMedia(query).matches)
    : serverResults;

  return {
    subscribe(onChange: () => void) {
      if (!canUseDOM) {
        return () => {};
      }

      const mediaQueryLists = queries.map((query) => window.matchMedia(query));

      // A new array makes React render again, so keep the old one while
      // the values are the same.
      const update = () => {
        const next = queries.map((query) => window.matchMedia(query).matches);
        if (next.some((value, index) => value !== results[index])) {
          results = next;
          return true;
        }
        return false;
      };

      update();

      const handleChange = () => {
        if (update()) {
          onChange();
        }
      };

      for (const mediaQueryList of mediaQueryLists) {
        mediaQueryList.addEventListener('change', handleChange);
      }
      return () => {
        for (const mediaQueryList of mediaQueryLists) {
          mediaQueryList.removeEventListener('change', handleChange);
        }
      };
    },
    getSnapshot() {
      return results;
    },
    getServerSnapshot() {
      return serverResults;
    },
  };
};

/**
 * Listen for changes to one or multiple media queries.
 *
 * ```tsx
 * const [s, m, l] = useMedia([
 *  'screen and (min-width: 0px)',
 *  'screen and (min-width: 300px)',
 *  'screen and (min-width: 600px)'
 * ])
 *
 * const darkMode = useMedia('(prefers-color-scheme: dark)');
 * ```
 */
export function useMedia(query: string): boolean;
export function useMedia(query: string[]): boolean[];
export function useMedia(query: string[] | string): boolean | boolean[] {
  const queries = toArray(query);
  const queriesKey = JSON.stringify(queries);

  const store = useMemo(
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    () => createStore(queries),
    // eslint-disable-next-line react-hooks/preserve-manual-memoization
    [queriesKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const matches = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );

  if (Array.isArray(query)) {
    return matches;
  }

  return matches[0];
}
