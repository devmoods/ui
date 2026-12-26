import {
  type RefObject,
  useRef,
  useState,
  useEffect,
  useEffectEvent,
} from 'react';

import { isDisabledField } from './useDisabledField';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

interface PendingReset {
  event: Event;
  timer: ReturnType<typeof setTimeout>;
  onCancel?: () => void;
}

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
  const handleReset = useEffectEvent((field: T) => {
    if (defaultText !== undefined) {
      // The browser skipped the value setter during reset. Update React's
      // tracker so typing the same text again still calls onChange.
      const resetText = field.value;
      field.value = resetText;
    }
    onReset(field);
  });
  const prepare = () => {
    const input = inputRef.current;
    if (input && defaultText !== undefined) {
      // Keep the shown text in case a later listener stops the reset.
      const shown = input.value;
      input.defaultValue = defaultText;
      if (input.value !== shown) {
        input.value = shown;
      }
    }
  };
  const prepareOnReset = useEffectEvent(prepare);
  const [resets] = useState(() => new Set<PendingReset>());

  useSafeLayoutEffect(() => {
    if (resets.size) {
      prepare();
    }
  });

  useEffect(() => {
    const root = enabled && inputRef.current?.getRootNode();
    if (!root) {
      return;
    }
    // One timer per reset, so a stopped reset does not drop the work of an
    // earlier one that went through.
    const listener = (event: Event) => {
      // The current field: React puts a new element in the ref when the
      // component switches to another one, like an input to a textarea.
      const field = inputRef.current;
      if (event.target !== field?.form) {
        return;
      }
      prepareOnReset();
      const timer = setTimeout(() => {
        resets.delete(pending);
        if (event.defaultPrevented) {
          pending.onCancel?.();
        } else {
          handleReset(field);
        }
      });
      const pending: PendingReset = { event, timer };
      resets.add(pending);
    };
    root.addEventListener('reset', listener, true);
    return () => {
      resets.forEach(({ timer }) => clearTimeout(timer));
      resets.clear();
      root.removeEventListener('reset', listener, true);
    };
  }, [inputRef, enabled, resets]);
  return resets;
}

// Even after preventDefault, a reset handler can change the value before
// React renders it. Defer a blur or popup close for the whole dispatch.
// Keep one commit in case both happen. Hide a draft during render only
// after the reset has succeeded.
export function isResetting(
  resets: ReadonlySet<PendingReset>,
  onCancel?: () => void,
) {
  for (const pending of resets) {
    const { event } = pending;
    if (onCancel && (event.eventPhase !== Event.NONE || pending.onCancel)) {
      pending.onCancel = onCancel;
      return true;
    }
    if (!event.defaultPrevented && event.eventPhase === Event.NONE) {
      return true;
    }
  }
  return false;
}

// After a canceled reset, finish only the same draft, with the latest
// limits. A disabled fieldset can lock a field without changing its props.
// Pickers then discard their text. Numeric fields keep it until unlocked.
export function useDeferBlurOnReset(
  resets: ReadonlySet<PendingReset>,
  inputRef: RefObject<HTMLInputElement | null>,
  text: string | null,
  commit: (field: HTMLInputElement) => void,
  discardOnLock?: () => void,
) {
  const latest = useRef({ text, commit, discardOnLock });
  useSafeLayoutEffect(() => {
    latest.current = { text, commit, discardOnLock };
  });

  return () => {
    const field = inputRef.current;
    return isResetting(resets, () => {
      if (
        !field ||
        field !== inputRef.current ||
        text === null ||
        text !== latest.current.text ||
        isResetting(resets)
      ) {
        return;
      }

      if (field.readOnly || isDisabledField(field)) {
        latest.current.discardOnLock?.();
      } else {
        latest.current.commit(field);
      }
    });
  };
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
