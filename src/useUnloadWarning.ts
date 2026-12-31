import { type RefObject, useEffect } from 'react';

/**
 * While `enabled`, the browser asks before the page is reloaded or closed.
 * The browser decides the words. It only asks when the user has touched the
 * page, and Safari on iPhone and iPad does not ask. `ref` is an element in
 * the window to guard.
 */
export function useUnloadWarning(
  enabled: boolean,
  ref: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const win = ref.current?.ownerDocument.defaultView ?? window;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // oxlint-disable-next-line typescript/no-deprecated -- Chrome and Edge before 119 only look at this one
      event.returnValue = true;
    };

    // Only while it is needed, as Firefox can not keep a page with this
    // listener in its back/forward cache.
    win.addEventListener('beforeunload', warn);
    return () => win.removeEventListener('beforeunload', warn);
  }, [enabled, ref]);
}
