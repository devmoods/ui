import { type RefObject } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

/**
 * Calls `onText` with text that was in the field before React was there: typed
 * while the page loaded, or filled in by the browser. There is no event for
 * it, and the next render would write over it. So it is read in a layout
 * effect, before that render.
 */
export function useTextBeforeHydration(
  inputRef: RefObject<HTMLInputElement | null>,
  renderedText: string,
  onText: (text: string) => void,
) {
  useSafeLayoutEffect(() => {
    const text = inputRef.current!.value;
    if (text !== renderedText) {
      onText(text);
    }
    // Only on mount, with the text of the first render.
  }, []);
}
