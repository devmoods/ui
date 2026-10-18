import { useEffect } from 'react';

export function useScrollToTop() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
}

export function ScrollToTop() {
  useScrollToTop();
  return <></>;
}
