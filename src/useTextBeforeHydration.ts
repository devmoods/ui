import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import { flushSync } from 'react-dom';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// A text field leaves out line breaks, so they are not a sign of typing.
const withoutBreaks = (text: string) => text.replace(/[\r\n]/g, '');

/**
 * Calls `onText` with text that was in the field before React was there: typed
 * while the page loaded, or filled in by the browser. There is no event for
 * it, and the next render would write over it. So it is read in a layout
 * effect, before that render.
 *
 * When focus is not in the field any more, no blur comes to save the text, so
 * `save` is called.
 */
export function useTextBeforeHydration(
  inputRef: RefObject<HTMLInputElement | null>,
  renderedText: string,
  onText: (text: string) => void,
  save: () => void,
) {
  const hasTextRef = useRef(false);
  useSafeLayoutEffect(() => {
    const text = inputRef.current!.value;
    if (withoutBreaks(text) !== withoutBreaks(renderedText)) {
      hasTextRef.current = true;
      onText(text);
    }
    // Only on mount, with the text of the first render.
  }, []);

  const saveWithoutBlur = useEffectEvent(() => {
    if (!inputRef.current?.matches(':focus')) {
      // Rendered at once, as DateTimePicker joins the time with the date that
      // was saved just before it.
      flushSync(save);
    }
  });

  useEffect(() => {
    if (!hasTextRef.current) {
      return;
    }
    // After the render with the text. React can not flush in an effect.
    const timer = setTimeout(() => saveWithoutBlur());
    return () => clearTimeout(timer);
  }, []);
}
