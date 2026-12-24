import { useRef } from 'react';
import { flushSync } from 'react-dom';

import { formatShortDate, validDate } from './dateLocale';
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
  isTyping: boolean;
  /** Saves the typed text, or throws it away when it can not be used. */
  save: () => void;
}

/** A day in a form, like `2026-10-20`, or an empty text without one. */
export function toFormDate(date: Date | null | undefined) {
  const day = validDate(date);
  return day ? formatShortDate(day, undefined) : '';
}

/**
 * Sends a value in a form for a field that shows it in another way, like a
 * date in the language of the user.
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
  isTyping,
  save,
}: FormValueProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const resets = useFormReset(ref, () => {}, true, resetValue);
  useSaveBeforeSubmit(ref, isTyping, () => flushSync(save));

  return (
    <textarea
      ref={ref}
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
