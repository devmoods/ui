import * as React from 'react';

export function useScrollToTop() {
  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, []);
}

export function ScrollToTop() {
  useScrollToTop();
  return <></>;
}
