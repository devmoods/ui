import { useEffect } from 'react';

export function useScrollToTop() {
  useEffect(() => {
    // At once, also when `global.css` makes scrolling smooth.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);
}

export function ScrollToTop() {
  useScrollToTop();
  return <></>;
}
