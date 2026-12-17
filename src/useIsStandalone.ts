import { useMemo, useSyncExternalStore } from 'react';

function createStore() {
  const media = globalThis.window?.matchMedia?.('(display-mode: standalone)');

  return {
    subscribe(onChange: () => void) {
      media?.addEventListener?.('change', onChange);
      return () => media?.removeEventListener?.('change', onChange);
    },
    getSnapshot() {
      const nav = globalThis.window?.navigator;
      return (
        media?.matches === true ||
        (nav != null && 'standalone' in nav && nav.standalone === true)
      );
    },
  };
}

/**
 * Whether the app is running in standalone mode, including when opened
 * from the home screen on iOS. Returns false until hydration finishes
 * when the page is rendered on the server.
 */
export function useIsStandalone(): boolean {
  const store = useMemo(createStore, []);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => false);
}
