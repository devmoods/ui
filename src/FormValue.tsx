import { type Ref, useImperativeHandle, useReducer, useRef } from 'react';
import { flushSync } from 'react-dom';

import { isResetting, useFormReset } from './useFormReset';
import { useSaveBeforeSubmit } from './useSaveBeforeSubmit';

interface FormValueProps {
  name: string;
  form: string | undefined;
  disabled: boolean | undefined;
  value: string;
  /** What a form reset goes back to. */
  resetValue: string;
  /** Whether the user has typed text that is not in `value` yet. */
  isTyping?: boolean;
  /** Saves the typed text, or throws it away when it can not be used. */
  save?: () => void;
  /**
   * Sets the value before the next render, so `onChange` of the field and of
   * the form can read the form. The next render sets `value` again, also when
   * the app did not take the change.
   */
  ref?: Ref<(value: string) => void>;
}

/**
 * Sends a value in a form for a field that shows it in another way, like a
 * date or a number in the language of the user.
 *
 * It is a textarea, as a form reset does not change a hidden input, and a
 * second text input stops Enter from sending a form without a button.
 */
export function FormValue({
  name,
  form,
  disabled,
  value,
  resetValue,
  isTyping = false,
  save,
  ref,
}: FormValueProps) {
  const elementRef = useRef<HTMLTextAreaElement>(null);
  const resets = useFormReset(elementRef, () => {}, true, resetValue);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  useImperativeHandle(
    ref,
    () => (next) => {
      elementRef.current!.value = next;
      rerender();
    },
    [],
  );
  useSaveBeforeSubmit(elementRef, isTyping, () => save && flushSync(save));

  return (
    <textarea
      ref={elementRef}
      name={name}
      form={form}
      disabled={disabled}
      readOnly
      // Firefox else fills in the old value when the page is loaded again.
      autoComplete="off"
      style={{ display: 'none' }}
      value={isResetting(resets) ? resetValue : value}
    />
  );
}
