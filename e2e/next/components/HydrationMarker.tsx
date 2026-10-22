'use client';

import { useEffect } from 'react';

// Sets `data-hydrated` on <html> when the page has hydrated, so the tests
// know when to look for errors.
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = 'true';
  }, []);
  return null;
}
