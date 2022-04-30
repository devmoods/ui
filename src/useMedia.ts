import * as React from 'react';

import { canUseDOM } from './dom';

export function useMedia(query: string, initialMatches = true) {
  const [matches, setMatches] = React.useState(() => {
    if (!canUseDOM || !window.matchMedia) {
      return initialMatches;
    }

    return window.matchMedia(query).matches;
  });

  React.useEffect(() => {
    if (!canUseDOM || !window.matchMedia) {
      return;
    }

    const mediaQueryList = window.matchMedia(query);
    setMatches(mediaQueryList.matches);

    const handleChange = (e: MediaQueryListEvent) => {
      setMatches(e.matches);
    };

    mediaQueryList.addEventListener('change', handleChange);
    return () => {
      mediaQueryList.removeEventListener('change', handleChange);
    };
  }, [query]);

  return matches;
}

/**
 * Attach multiple MediaQuery listeners
 *
 * ```tsx
 * const [s, m, l] = useMediaBatch([
 *  'screen and (min-width: 0px)',
 *  'screen and (min-width: 300px)',
 *  'screen and (min-width: 600px)'
 * ])
 * ```
 */
export function useMediaBatch(mediaQueries: string[]) {
  const queries = React.useMemo(() => mediaQueries, [mediaQueries]);

  const [matches, setMatches] = React.useState<boolean[]>(() => {
    if (!canUseDOM || !window.matchMedia) {
      return [true];
    }

    return queries.map(query => window.matchMedia(query).matches);
  });

  React.useEffect(() => {
    if (!canUseDOM || !window.matchMedia) {
      return undefined;
    }

    const mediaQueryLists = queries.map(query => window.matchMedia(query));

    setMatches(mediaQueryLists.map(mediaQueryList => mediaQueryList.matches));

    // eslint-disable-next-line
    const handleChange = (e: any) => {
      setMatches(mediaQueryLists.map(mediaQueryList => mediaQueryList.matches));
    };

    for (const mediaQueryList of mediaQueryLists) {
      mediaQueryList.addEventListener('change', handleChange);
    }

    return () => {
      for (const mediaQueryList of mediaQueryLists) {
        mediaQueryList.removeEventListener('change', handleChange);
      }
    };
  }, [queries]);

  return matches;
}
