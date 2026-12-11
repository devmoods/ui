import { type RefObject, useEffect, useEffectEvent } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

/**
 * Calls `onReset` after the form of `inputRef` is reset, for fields that
 * keep their own value without `value`. The browser sets the input back to
 * its default then, without an input event.
 *
 * The listener is on the document, or the shadow root the input is in, so
 * it follows the input's current form, also one named with `form`. It waits
 * until all reset handlers have run, as one of them may cancel the reset.
 */
export function useFormReset<T extends HTMLInputElement | HTMLTextAreaElement>(
  inputRef: RefObject<T | null | undefined>,
  onReset: (input: T) => void,
  enabled = true,
) {
  const handleReset = useEffectEvent(onReset);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const input = inputRef.current;
    if (!input) {
      return;
    }
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const listener = (event: Event) => {
      if (event.target !== input.form) {
        return;
      }
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (!event.defaultPrevented) {
          handleReset(input);
        }
      });
    };
    const root = input.getRootNode();
    root.addEventListener('reset', listener, true);
    return () => {
      clearTimeout(timeoutId);
      root.removeEventListener('reset', listener, true);
    };
  }, [inputRef, enabled]);
}

/**
 * Keeps `defaultChecked` of a controlled checkbox or radio equal to
 * `checked`. React sets it only on mount, and a form reset checks the
 * input as it was then. So after a change, a reset showed and sent the
 * first value, while the app still had the new one.
 */
export function useResetChecked(
  inputRef: RefObject<HTMLInputElement | null>,
  checked: boolean | undefined,
) {
  useSafeLayoutEffect(() => {
    const input = inputRef.current;
    if (input && checked !== undefined) {
      input.defaultChecked = checked;
    }
  }, [inputRef, checked]);
}
