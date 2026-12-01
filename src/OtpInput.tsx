import styles from './OtpInput.module.scss';

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, useForkedRef, withAs } from './utils';

export interface OtpInputProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** The number of characters in the code. Default 6. */
  length?: number;
  /** `digits` (default) or `alphanumeric` (letters and digits). */
  characters?: 'digits' | 'alphanumeric';
  /** Called with the code when the last character is typed or pasted. */
  onComplete?: (code: string) => void;
}

const notAllowed = {
  digits: /[^0-9]/g,
  alphanumeric: /[^0-9a-zA-Z]/g,
};

/**
 * A field for a one-time code, shown as one box per character.
 *
 * It is one real `<input>` on top of the boxes, so autofill from SMS and
 * email, paste, password managers and screen readers work as in a normal
 * field. Spaces and dashes in pasted text are removed.
 */
export const OtpInput = withAs<OtpInputProps, 'input'>(function OtpInput({
  as: Component = 'input',
  label,
  hint,
  error,
  length = 6,
  characters = 'digits',
  onComplete,
  value,
  defaultValue,
  onChange,
  onFocus,
  onBlur,
  onClick,
  onSelect,
  onKeyDown,
  disabled,
  id,
  className,
  style,
  ref,
  ...props
}) {
  const reactId = useId();
  const inputId = id || reactId;
  const inputRef = useRef<HTMLInputElement>(null);
  const forkedRef = useForkedRef(ref, inputRef);

  const [innerValue, setInnerValue] = useState(`${defaultValue ?? ''}`);
  // Like React, `null` means not controlled.
  const controlled = value != null;
  const code = controlled ? `${value}` : innerValue;

  const [focused, setFocused] = useState(false);
  const [selection, setSelection] = useState<[number, number]>([0, 0]);

  const readSelection = (input: HTMLInputElement) => {
    // Always a number, as the input is `type="text"`.
    const start = input.selectionStart!;
    const end = input.selectionEnd!;
    // A full code has no room for a new character. Select the one at the
    // caret, so typing replaces it.
    if (start === end && input.value.length >= length) {
      const at = Math.min(start, length - 1);
      input.setSelectionRange(at, at + 1);
      setSelection([at, at + 1]);
      return;
    }
    setSelection([start, end]);
  };

  // The text in the input does not line up with the boxes, so a tap puts
  // the caret after the last character instead of where it landed.
  const moveCaretToEnd = (input: HTMLInputElement) => {
    const end = input.value.length;
    input.setSelectionRange(end, end);
    readSelection(input);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const next = input.value
      .replace(notAllowed[characters], '')
      .slice(0, length);
    if (next === code) {
      return;
    }
    input.value = next;
    if (!controlled) {
      setInnerValue(next);
    }
    onChange?.(e);
    readSelection(input);
    if (next.length === length) {
      setCompleted({ code: next });
    }
  };

  // onComplete runs after the render with the new value, not in the change
  // handler. Then a parent that keeps the value in state has it too, and a
  // form sent from onComplete with `requestSubmit` sees the full code.
  const [completed, setCompleted] = useState<{ code: string } | null>(null);
  useSafeLayoutEffect(() => {
    if (completed) {
      onComplete?.(completed.code);
    }
    // Only for a new completed code, not when onComplete changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completed]);

  const [start, end] = selection;
  const slots = Array.from({ length }, (_, index) => {
    const char = code[index];
    const active =
      focused &&
      (start === end
        ? index === Math.min(start, length - 1)
        : index >= start && index < end);
    return (
      <div
        key={index}
        className={styles.slot}
        data-active={active || undefined}
        data-filled={!!char || undefined}
      >
        {char}
        {active && !char && start === end && <span className={styles.caret} />}
      </div>
    );
  });

  return (
    <div
      className={cx(styles.root, className)}
      style={style}
      data-error={!!error}
      aria-disabled={!!disabled}
    >
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}

      <div className={styles.slots}>
        <div className={styles.boxes} aria-hidden>
          {slots}
        </div>
        <Component
          inputMode={characters === 'digits' ? 'numeric' : 'text'}
          autoComplete="one-time-code"
          autoCapitalize={characters === 'digits' ? undefined : 'characters'}
          autoCorrect="off"
          spellCheck={false}
          pattern={
            characters === 'digits'
              ? `[0-9]{${length}}`
              : `[0-9a-zA-Z]{${length}}`
          }
          {...props}
          type="text"
          ref={forkedRef}
          id={inputId}
          disabled={disabled}
          value={code}
          aria-describedby={cx(
            props['aria-describedby'],
            !!hint && `${inputId}_hint`,
            !!error && `${inputId}_error`,
          )}
          aria-invalid={!!error}
          className={styles.input}
          onChange={handleChange}
          onFocus={(e: React.FocusEvent<HTMLInputElement>) => {
            onFocus?.(e);
            setFocused(true);
            moveCaretToEnd(e.currentTarget);
          }}
          onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
            onBlur?.(e);
            setFocused(false);
          }}
          onClick={(e: React.MouseEvent<HTMLInputElement>) => {
            onClick?.(e);
            if (!e.defaultPrevented) {
              moveCaretToEnd(e.currentTarget);
            }
          }}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
            onKeyDown?.(e);
            const input = e.currentTarget;
            const from = input.selectionStart!;
            // In a full code one character is selected. The browser would
            // only shrink the selection to a caret, which is then widened
            // to the same character again.
            if (
              e.defaultPrevented ||
              e.shiftKey ||
              input.value.length < length ||
              input.selectionEnd! - from !== 1
            ) {
              return;
            }
            const step =
              e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
            const at = from + step;
            if (step && at >= 0 && at < length) {
              e.preventDefault();
              input.setSelectionRange(at, at + 1);
              setSelection([at, at + 1]);
            }
          }}
          onSelect={(e: SyntheticEvent<HTMLInputElement>) => {
            onSelect?.(e);
            readSelection(e.currentTarget);
          }}
        />
      </div>

      {error && (
        <TextErrorMessage id={`${inputId}_error`} role="alert">
          {error}
        </TextErrorMessage>
      )}
    </div>
  );
});
