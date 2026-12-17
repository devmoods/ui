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
 * Returns `true` when `(display-mode: standalone)` matches or iOS reports
 * `navigator.standalone === true`. The `fullscreen` and `minimal-ui` display
 * modes alone do not count, even for installed apps.
 * Returns `false` on the server and during hydration.
 */
export function useIsStandalone(): boolean {
  const store = useMemo(createStore, []);
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => false);
}
