import * as React from 'react';

export function useMedia(query: string, initialMatches = true) {
  const [matches, setMatches] = React.useState(() => {
    if (!window.matchMedia) {
      return initialMatches;
    }

    return window.matchMedia(query).matches;
  });

  React.useEffect(() => {
    if (!window.matchMedia) {
      return;
    }

    const mediaQueryList = window.matchMedia(query);
    setMatches(mediaQueryList.matches);

    const handleChange = (e: MediaQueryListEvent) => {
      setMatches(e.matches);
    };

    mediaQueryList.addListener(handleChange);
    return () => {
      mediaQueryList.removeListener(handleChange);
    };
  }, [query]);

  return matches;
}
