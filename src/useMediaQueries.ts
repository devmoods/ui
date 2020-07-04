import { useEffect, useMemo, useState } from 'react';

/**
 * Attach multiple MediaQuery listeners
 *
 * ```tsx
 * const [s, m, l] = useMediaQueries([
 *  'screen and (min-width: 0px)',
 *  'screen and (min-width: 300px)',
 *  'screen and (min-width: 600px)'
 * ])
 * ```
 */
export function useMediaQueries(mediaQueries: string[]) {
  const queries = useMemo(() => mediaQueries, [mediaQueries]);

  const [matches, setMatches] = useState<boolean[]>(() => {
    if (!window.matchMedia) {
      return [true];
    }

    return queries.map(query => window.matchMedia(query).matches);
  });

  useEffect(() => {
    if (!window.matchMedia) {
      return undefined;
    }

    const mediaQueryLists = queries.map(query => window.matchMedia(query));

    setMatches(mediaQueryLists.map(mediaQueryList => mediaQueryList.matches));

    // eslint-disable-next-line
    const handleChange = (e: any) => {
      setMatches(mediaQueryLists.map(mediaQueryList => mediaQueryList.matches));
    };

    for (const mediaQueryList of mediaQueryLists) {
      mediaQueryList.addListener(handleChange);
    }

    return () => {
      for (const mediaQueryList of mediaQueryLists) {
        mediaQueryList.removeListener(handleChange);
      }
    };
  }, [queries]);

  return matches;
}
