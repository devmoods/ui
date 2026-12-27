import { scrollPageToTop } from '@devmoods/ui';
import { useEffect } from 'react';

/** Like an app in a native shell, that tells about a tap on the status bar. */
export function useStatusBarTap() {
  useEffect(() => {
    window.addEventListener('status-bar-tap', scrollPageToTop);
    return () => window.removeEventListener('status-bar-tap', scrollPageToTop);
  }, []);
}
