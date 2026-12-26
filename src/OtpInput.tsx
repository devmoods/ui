import styles from './OtpInput.module.scss';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useTextBeforeHydration } from './useTextBeforeHydration';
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

// Sets the value as the browser does when the user types, so React calls
// onChange with a normal change event.
function setNativeValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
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
  onPaste,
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

  const boxesRef = useRef<HTMLDivElement>(null);

  // Values from props follow the same rules as typed text, so the boxes,
  // the input and the form always hold the same code.
  const clean = (text: string) =>
    text.replace(notAllowed[characters], '').slice(0, length);

  const [innerValue, setInnerValue] = useState(`${defaultValue ?? ''}`);
  // Like React, `null` means not controlled.
  const controlled = value != null;
  const code = clean(controlled ? `${value}` : innerValue);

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

  const moveCaretToEnd = (input: HTMLInputElement) => {
    const end = input.value.length;
    input.setSelectionRange(end, end);
    readSelection(input);
  };

  // The text in the input does not line up with the boxes, so a tap picks
  // the character from the box nearest the finger. A tap after the last
  // character puts the caret at the end. Without layout (no sizes), it
  // also goes to the end.
  const moveCaretToTap = (input: HTMLInputElement, x: number) => {
    let index = -1;
    let nearest = Infinity;
    [...boxesRef.current!.children].forEach((box, i) => {
      const { left, right } = box.getBoundingClientRect();
      const distance = Math.abs(x - (left + right) / 2);
      if (right > left && distance < nearest) {
        nearest = distance;
        index = i;
      }
    });
    if (index === -1 || index >= input.value.length) {
      moveCaretToEnd(input);
      return;
    }
    input.setSelectionRange(index, index + 1);
    setSelection([index, index + 1]);
  };

  // A character that is not allowed must not replace the selected one. The
  // browser has already removed it when the change handler runs.
  useEffect(() => {
    const input = inputRef.current!;
    const onBeforeInput = (e: InputEvent) => {
      if (e.data && !e.data.replace(notAllowed[characters], '')) {
        e.preventDefault();
      }
    };
    input.addEventListener('beforeinput', onBeforeInput);
    return () => input.removeEventListener('beforeinput', onBeforeInput);
  }, [characters]);

  // A form reset sets the input back to the value React last rendered.
  // Without `value`, go back to `defaultValue` instead. Also in a shadow
  // root, which the reset event does not leave.
  const defaultCode = `${defaultValue ?? ''}`;
  useFormReset(
    inputRef,
    () => setInnerValue(defaultCode),
    !controlled,
    clean(defaultCode),
  );

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const next = clean(input.value);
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

  // A code can be typed or filled in while the page loads, before React is
  // there. It goes the same way as one typed later.
  const [selectionBefore, setSelectionBefore] = useState<
    [number, number] | null
  >(null);
  useTextBeforeHydration(
    inputRef,
    code,
    (text) => {
      const input = inputRef.current!;
      const place = (end: number) => clean(text.slice(0, end)).length;
      setSelectionBefore([
        place(input.selectionStart!),
        place(input.selectionEnd!),
      ]);
      // React only calls onChange for text it has not seen in the field.
      input.value = code;
      setNativeValue(input, text);
    },
    () => {},
  );

  // Focus from before React, also from `autoFocus`, sent no event to it.
  useSafeLayoutEffect(() => {
    const input = inputRef.current!;
    if (input.matches(':focus')) {
      setFocused(true);
      readSelection(input);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the render that writes the code in the field, as that moves the
  // caret to the end.
  useSafeLayoutEffect(() => {
    const input = inputRef.current!;
    if (selectionBefore && input.matches(':focus')) {
      input.setSelectionRange(...selectionBefore);
      readSelection(input);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionBefore]);

  // onComplete runs after the render with the new value, not in the change
  // handler. Then a parent that keeps the value in state has it too, and a
  // form sent from onComplete with `requestSubmit` sees the full code.
  const [completed, setCompleted] = useState<{ code: string } | null>(null);
  // Effects run again when a hidden <Activity> is shown. Report each code
  // once, or a login form could be sent twice.
  const reported = useRef(completed);
  useSafeLayoutEffect(() => {
    if (completed && completed !== reported.current) {
      reported.current = completed;
      // A controlled parent may not take the new value, or may change its
      // case, like a parent that keeps codes in capitals. Report the code
      // the input really holds.
      const held = inputRef.current!.value;
      if (held.toLowerCase() === completed.code.toLowerCase()) {
        onComplete?.(held);
      }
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

  const isInvalid =
    !!error ||
    props['aria-invalid'] === true ||
    props['aria-invalid'] === 'true';

  return (
    <div
      className={cx(styles.root, className)}
      style={style}
      data-error={isInvalid}
      data-disabled={!!disabled}
    >
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}

      {/* Codes are read left to right, also on a right-to-left page. */}
      <div className={styles.slots} dir="ltr">
        <div className={styles.boxes} aria-hidden ref={boxesRef}>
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
          aria-invalid={error ? true : props['aria-invalid']}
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
              moveCaretToTap(e.currentTarget, e.clientX);
            }
          }}
          onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
            onPaste?.(e);
            if (e.defaultPrevented || e.currentTarget.readOnly) {
              return;
            }
            const pasted = e.clipboardData
              .getData('text')
              .replace(notAllowed[characters], '');
            // A whole code replaces what is there, instead of being added
            // to it and cut off. Text without a single allowed character
            // must not replace the selected one.
            if (pasted.length >= length || !pasted) {
              e.preventDefault();
            }
            if (pasted.length >= length) {
              setNativeValue(e.currentTarget, pasted.slice(0, length));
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
              // Like Alt+Left, which goes back a page in the browser.
              e.altKey ||
              e.ctrlKey ||
              e.metaKey ||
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
