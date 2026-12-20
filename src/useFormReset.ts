import { type RefObject, useState, useEffect, useEffectEvent } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

/**
 * Calls `onReset` after the form of `inputRef` is reset, for fields that
 * keep their own value without `value`. The browser sets the input back to
 * its default then, without an input event.
 *
 * The listener is on the document, or the shadow root the input is in, so
 * it follows the input's current form, also one named with `form`. It waits
 * until all reset handlers have run, as one of them may cancel the reset.
 *
 * Give `defaultText` for a field that shows a value React controls. React
 * writes the shown text as the default text of the input, so the browser
 * reset it to the last text, and code that read the form right after
 * `form.reset()` got the old text. So the default text is set when the
 * reset starts, and again after React renders before the reset is done,
 * like when a reset handler sets state.
 */
export function useFormReset<T extends HTMLInputElement | HTMLTextAreaElement>(
  inputRef: RefObject<T | null | undefined>,
  onReset: (input: T) => void,
  enabled = true,
  defaultText?: string,
) {
  const handleReset = useEffectEvent(onReset);
  const getDefaultText = useEffectEvent(() => defaultText);
  const [timeouts] = useState(
    () => new Map<Event, ReturnType<typeof setTimeout>>(),
  );

  useSafeLayoutEffect(() => {
    if (timeouts.size && defaultText !== undefined && inputRef.current) {
      setDefaultText(inputRef.current, defaultText);
    }
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const input = inputRef.current;
    if (!input) {
      return;
    }
    const root = input.getRootNode();
    // One timer per reset, so a stopped reset does not drop the work of an
    // earlier one that went through.
    const listener = (event: Event) => {
      // The current field: React puts a new element in the ref when the
      // component switches to another one, like an input to a textarea.
      const field = inputRef.current;
      if (!field || event.target !== field.form) {
        return;
      }
      const text = getDefaultText();
      if (text !== undefined) {
        setDefaultText(field, text);
      }
      const timeoutId = setTimeout(() => {
        timeouts.delete(event);
        if (event.defaultPrevented) {
          return;
        }
        if (text !== undefined) {
          // The reset changes the text without the value setter, so React
          // still has the old text. Then typing the old text again would
          // not call onChange. Write the text again after the reset.
          const resetText = field.value;
          field.value = resetText;
        }
        handleReset(field);
      });
      timeouts.set(event, timeoutId);
    };
    root.addEventListener('reset', listener, true);
    return () => {
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      root.removeEventListener('reset', listener, true);
    };
  }, [inputRef, enabled, timeouts]);
  return timeouts;
}

// A blur or popup close can happen immediately after form.reset(), before
// the timer has discarded the draft. During dispatch a later handler could
// still cancel the reset.
export function wasReset(resets: ReadonlyMap<Event, unknown>) {
  return [...resets.keys()].some(
    (event) => event.eventPhase === Event.NONE && !event.defaultPrevented,
  );
}

function setDefaultText(
  input: HTMLInputElement | HTMLTextAreaElement,
  text: string,
) {
  // An input the user has not changed shows its default text. Keep what it
  // shows, in case a later listener stops the reset.
  const shown = input.value;
  input.defaultValue = text;
  if (input.value !== shown) {
    input.value = shown;
  }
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
