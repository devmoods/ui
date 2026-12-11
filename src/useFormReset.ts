import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';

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

/**
 * Makes a form reset put `text` in the input at once, for a field that
 * shows a value React controls. React writes the shown text as the default
 * text of the input, so the browser reset it to the last text, and code
 * that read the form right after `form.reset()` got the old text. The
 * default text is set when the reset starts, as React writes it again
 * after each change. Leave `text` out when the field is controlled.
 */
export function useResetText(
  inputRef: RefObject<HTMLInputElement | null>,
  text: string | undefined,
) {
  const textRef = useRef(text);
  useEffect(() => {
    textRef.current = text;
  });
  const enabled = text !== undefined;
  useEffect(() => {
    const input = inputRef.current;
    if (!enabled || !input) {
      return;
    }
    const listener = (event: Event) => {
      if (event.target !== input.form) {
        return;
      }
      // An input the user has not changed shows its default text. Keep
      // what it shows, in case a later listener stops the reset.
      const shown = input.value;
      input.defaultValue = textRef.current!;
      if (input.value !== shown) {
        input.value = shown;
      }
      // The reset changes the text without the value setter, so React
      // still has the old text. Then typing the old text again would not
      // call onChange. Write the text again after the reset.
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        if (!event.defaultPrevented) {
          const resetText = input.value;
          input.value = resetText;
        }
      });
    };
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const root = input.getRootNode();
    root.addEventListener('reset', listener, true);
    return () => {
      clearTimeout(timeoutId);
      root.removeEventListener('reset', listener, true);
    };
  }, [inputRef, enabled]);
}
