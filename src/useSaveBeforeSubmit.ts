import { type RefObject, useEffect, useEffectEvent } from 'react';

/**
 * Saves typed text before the form of `fieldRef` is sent. A form can be sent
 * with focus still in a field or its popup, like with a keyboard shortcut,
 * and would then send the value from before the text. `save` must render
 * before it returns, like with `flushSync`.
 *
 * The browser has checked the form by then, so it is checked again: the
 * text can have been thrown away, or have emptied a required field.
 */
export function useSaveBeforeSubmit(
  fieldRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  isTyping: boolean,
  save: () => void,
) {
  const handleSubmit = useEffectEvent((event: Event) => {
    const form = fieldRef.current?.form;
    if (!isTyping || !form || event.target !== form) {
      return;
    }
    save();

    const { submitter } = event as SubmitEvent;
    const isChecked =
      !form.noValidate &&
      !(submitter as HTMLButtonElement | null)?.formNoValidate;
    if (isChecked && !form.reportValidity()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  useEffect(() => {
    // Before the handlers of the app, also in a shadow root.
    const page = fieldRef.current!.getRootNode();
    page.addEventListener('submit', handleSubmit, true);
    return () => page.removeEventListener('submit', handleSubmit, true);
  }, [fieldRef]);
}
