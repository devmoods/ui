import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useReducer,
  useRef,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

function stop(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Saves typed text before the form of `fieldRef` is sent. A form can be sent
 * with focus still in a field or its popup, like with a keyboard shortcut,
 * and would then send the value from before the text. `save` must render
 * before it returns, like with `flushSync`.
 *
 * The browser has checked the form by then, so it is checked again: the
 * text can have been thrown away, or have emptied a required field.
 *
 * Returns a function to call right before `onChange`. An app can send the
 * form from there, before the render that knows the text is saved, and it
 * must not be saved twice.
 *
 * Write the new text in the field before that too, so the browser checks the
 * new value and not the old one. The function also renders again, which sets
 * the field back when the app does not take the change.
 */
export function useSaveBeforeSubmit(
  fieldRef: RefObject<HTMLInputElement | null>,
  isTyping: boolean,
  save: () => void,
) {
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const isSavedRef = useRef(false);
  useSafeLayoutEffect(() => {
    isSavedRef.current = false;
  });

  const handleSubmit = useEffectEvent((event: Event) => {
    const form = fieldRef.current?.form;
    if (!isTyping || isSavedRef.current || !form || event.target !== form) {
      return;
    }
    try {
      save();
    } catch (error) {
      // The browser reports it and goes on to send the form.
      stop(event);
      throw error;
    }

    const { submitter } = event as SubmitEvent;
    const isChecked =
      !form.noValidate &&
      !(submitter as HTMLButtonElement | null)?.formNoValidate;
    if (isChecked && !form.reportValidity()) {
      stop(event);
    }
  });

  useEffect(() => {
    // Before the handlers of the app, also in a shadow root.
    const page = fieldRef.current!.getRootNode();
    page.addEventListener('submit', handleSubmit, true);
    return () => page.removeEventListener('submit', handleSubmit, true);
  }, [fieldRef]);

  return useCallback(() => {
    isSavedRef.current = true;
    rerender();
  }, []);
}
