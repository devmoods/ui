import { useMemo, useState, useEffect } from 'react';

import { canUseDOM } from './dom';
import { toArray } from './utils';

const createStore = (queries: string[]) => {
  let results: boolean[] = canUseDOM
    ? queries.map((query) => window.matchMedia(query).matches)
    : queries.map(() => true);

  return {
    subscribe(onChange: () => void) {
      if (!canUseDOM) {
        return () => {};
      }

      const mediaQueryLists = queries.map((query) => window.matchMedia(query));

      results = mediaQueryLists.map((mediaQueryList) => mediaQueryList.matches);

      const handleChange = () => {
        results = queries.map((query) => window.matchMedia(query).matches);
        onChange();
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
      return results;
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
  const queriesKey = queries.join('/');

  const store = useMemo(
    () => createStore(queries),
    [queriesKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const [matches, setMatches] = useState(() => {
    return store.getSnapshot();
  });

  useEffect(() => {
    store.subscribe(() => setMatches(store.getSnapshot()));
  }, [store, setMatches]);

  if (Array.isArray(query)) {
    return matches;
  }

  return matches[0];
}
