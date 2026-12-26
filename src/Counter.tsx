import styles from './Counter.module.scss';

import {
  useRef,
  type ComponentPropsWithRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { IoIosAdd, IoIosRemove } from 'react-icons/io';

import { FormValue } from './FormValue';
import { isComposingKey } from './isComposingKey';
import { useLocale } from './LocaleProvider';
import { numberStyleFor, plainNumber, toFormNumber } from './numberStyle';
import { isDisabledField } from './useDisabledField';
import { useDeferBlurOnReset, useFormReset } from './useFormReset';
import { useText } from './useText';
import { useTextBeforeHydration } from './useTextBeforeHydration';
import { cx, useForkedRef } from './utils';

export interface CounterProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'onChange'
> {
  /** Accessible name for the field. An explicit aria-label wins. */
  label?: string;
  onChange?: (event: CounterChangeEvent) => void;
  error?: boolean;
  decreaseIcon?: ReactNode;
  increaseIcon?: ReactNode;
  /**
   * A small Counter, 32px tall (44px on touch screens), for rows in a list or a toolbar. By default
   * it is as tall as the other fields, like `Input`.
   */
  compact?: boolean;
}

type CounterValue = string | number;

interface CounterEdit {
  valueBeforeTyping?: number;
  pending: number[];
}

type CounterChangeEventTarget = Omit<
  React.ChangeEvent<HTMLInputElement>['target'],
  'value'
> & {
  value: CounterValue;
};

interface CounterChangeEvent extends Omit<
  React.ChangeEvent<HTMLInputElement>,
  'target'
> {
  target: CounterChangeEventTarget;
}

/**
 * <Counter />
 *
 * a11y: https://www.w3.org/TR/wai-aria-practices-1.1/#spinbutton
 */
export function Counter({
  id,
  name,
  label,
  value,
  defaultValue,
  onChange,
  min: _min = -Infinity,
  max: _max = Infinity,
  step: _step = 1,
  disabled,
  error,
  className,
  style,
  onFocus,
  onBlur,
  onKeyDown,
  ref,
  decreaseIcon,
  increaseIcon,
  compact = false,
  ...props
}: CounterProps) {
  const t = useText();
  // A number in the field has the decimal mark of the locale, like 2,5 in
  // `nb`, and no groups, as the user edits it.
  const { decimal, groups } = numberStyleFor(useLocale());
  // The other mark is read as a decimal mark too, unless the locale puts it
  // between groups, like `.` in German 1.500 or `,` in English 1,500.
  const typedNumber = partialNumber(
    ['.', ','].filter((mark) => mark === decimal || !groups.includes(mark)),
  );
  const toText = (number: CounterValue | readonly string[]) =>
    typeof number === 'number'
      ? plainNumber(number).replace('.', decimal)
      : number;
  const isControlled = value !== undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState<CounterEdit | null>(null);
  const forkedRef = useForkedRef(inputRef, ref);
  const setFormValueRef = useRef<(value: string) => void>(null);

  // The text in the field. It can be a number that is not finished yet, like
  // "1." or "-", so it is only synced from `value` when the number differs.
  const [inputValue, setInputValue] = useState(
    (isControlled ? value : defaultValue) ?? '',
  );

  const appNumber = toNumber(value);
  const inputNumber = toNumber(inputValue);
  const sync = isControlled && !Object.is(appNumber, inputNumber);

  // An immediate update, including a conversion in onChange, belongs to
  // this edit. Only remember numbers that the parent has yet to return.
  if (edit?.valueBeforeTyping !== undefined) {
    const waiting = sync && Object.is(appNumber, edit.valueBeforeTyping);
    setEdit({
      pending: waiting ? [...edit.pending, inputNumber] : edit.pending,
    });
  } else if (sync && edit) {
    // Several keystrokes can be waiting at once. Match each reply once,
    // in any order. A value the app supplies on its own replaces the edit.
    const match = edit.pending.findIndex((n) => Object.is(n, appNumber));
    setEdit(
      match < 0
        ? null
        : { pending: edit.pending.filter((_, i) => i !== match) },
    );
  }
  if (sync) {
    setInputValue(value);
  }

  // Without `value`, a form reset goes back to `defaultValue`. With `value`,
  // it drops unfinished text like `"-"` and shows the parent's value again.
  const resetValue = (isControlled ? value : defaultValue) ?? '';
  const resets = useFormReset(
    inputRef,
    () => {
      setEdit(null);
      setInputValue(resetValue);
    },
    true,
    String(toText(resetValue)),
  );

  const max = Number(_max);
  const min = Number(_min);
  const step = Number(_step);
  const integersOnly =
    Number.isInteger(step) &&
    min >= 0 &&
    Number.isInteger(min) &&
    (max === Infinity || Number.isInteger(max));

  // Buttons and keys clamp at once. Typed text is clamped on blur and
  // Enter, so the user can type "25" when `min` is 18 without "2" turning
  // into 18.
  const updateValue = (newValue: string | number, clamp = true) => {
    const nextValue = clamp
      ? clampValue(newValue, min, max)
      : toNumberOrText(newValue);
    setEdit(
      clamp
        ? null
        : {
            valueBeforeTyping: isControlled ? appNumber : undefined,
            pending: edit?.pending ?? [],
          },
    );

    // Keep the text while the user is typing, like "1." or "0,5".
    const isTypedText =
      typeof newValue === 'string' &&
      typeof nextValue === 'number' &&
      toNumber(newValue) === nextValue;
    setInputValue(isTypedText ? newValue : nextValue);
    // A button or key at a limit leaves the number as it is.
    if (
      clamp &&
      typeof nextValue === 'number' &&
      Object.is(nextValue, inputNumber)
    ) {
      return;
    }

    // Before onChange, so a form that is read, checked or sent there has the
    // new number.
    const input = inputRef.current!;
    const newText = clamp ? String(toText(nextValue)) : `${newValue}`;
    // Only when it is new, as writing it moves the caret.
    if (input.value !== newText) {
      input.value = newText;
    }
    setFormValueRef.current?.(toFormNumber(toNumber(nextValue)));
    const event = new Event('change');
    const target = {
      writable: false,
      value: { name, value: nextValue },
    };
    Object.defineProperty(event, 'target', target);
    Object.defineProperty(event, 'currentTarget', target);

    onChange?.(event as unknown as CounterChangeEvent);
  };

  const currentNumber = inputNumber || 0;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (
      e.defaultPrevented ||
      props.readOnly ||
      // The arrows also move in the list of an input method.
      isComposingKey(e.nativeEvent)
    ) {
      return;
    }
    if (e.key === 'Home' && min > -Infinity) {
      e.preventDefault();
      updateValue(min);
    } else if (e.key === 'End' && max < Infinity) {
      e.preventDefault();
      updateValue(max);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updateValue(addStep(currentNumber, step));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      updateValue(addStep(currentNumber, -step));
    } else if (e.key === 'Enter') {
      // Apply limits before Enter submits. A controlled form still sends
      // the value the parent has accepted by then.
      flushSync(fixTyped);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    typeText(e.target.value);
  };

  // Ignores anything that cannot become a number, like letters, or the group
  // mark of the locale.
  const typeText = (text: string) => {
    if (typedNumber.test(text)) {
      updateValue(text, false);
    }
  };

  // Apply limits or clear unfinished text on the next editable blur or
  // Enter. A locked blur leaves the edit pending.
  const fixTyped = () => {
    if (
      !edit ||
      props.readOnly ||
      disabled ||
      isDisabledField(inputRef.current)
    ) {
      return;
    }
    setEdit(null);
    if (isNaN(inputNumber)) {
      if (`${inputValue}` !== '') {
        updateValue('');
      }
    } else if (inputNumber < min || inputNumber > max) {
      updateValue(inputNumber);
    }
  };

  const shownText = String(toText(inputValue));
  useTextBeforeHydration(
    inputRef,
    shownText,
    (text) => {
      // Text that is ignored must not stay in the field.
      inputRef.current!.value = shownText;
      typeText(text);
    },
    fixTyped,
  );

  const deferBlur = useDeferBlurOnReset(resets, inputRef, shownText, fixTyped);

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (!deferBlur()) {
      fixTyped();
    }
    onBlur?.(e);
  };

  const handleButtonClick = (offset: number) => () => {
    updateValue(addStep(currentNumber, offset));

    if (!isTouchDevice()) {
      inputRef.current?.focus();
    }
  };

  const isInvalid =
    !!error ||
    props['aria-invalid'] === true ||
    props['aria-invalid'] === 'true';

  return (
    // A plain wrapper: the input is the spinbutton, and has the ARIA state.
    <div
      className={cx(styles.root, className)}
      style={style}
      data-error={isInvalid}
      data-compact={compact}
      id={id ? `${id}-container` : undefined}
    >
      <button
        type="button"
        onClick={handleButtonClick(-step)}
        className={cx(styles.button)}
        disabled={disabled || props.readOnly || currentNumber <= min}
        aria-label={t('counter.decrease')}
        tabIndex={-1}
      >
        {decreaseIcon ?? <IoIosRemove aria-hidden />}
      </button>
      <input
        aria-label={label}
        {...props}
        ref={forkedRef}
        id={id}
        role="spinbutton"
        // Screen readers read the number and the limits from these.
        aria-valuenow={isNaN(inputNumber) ? undefined : inputNumber}
        aria-valuemin={min === -Infinity ? undefined : min}
        aria-valuemax={max === Infinity ? undefined : max}
        aria-invalid={error || props['aria-invalid']}
        type="tel"
        // Phones show a keyboard with a decimal key when it is needed. The
        // pattern would make form validation reject decimals and negatives.
        // The number keypads on iPhones have no minus key, so a field that
        // takes negative numbers gets the full keyboard.
        inputMode={min < 0 ? 'text' : integersOnly ? 'numeric' : 'decimal'}
        pattern={integersOnly ? '[0-9]*' : undefined}
        className={cx(styles.value, styles.numberInput)}
        // Leave out a limit that is not set, instead of "Infinity".
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        value={toText(inputValue)}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        disabled={disabled}
        onFocus={(e) => {
          inputRef.current?.select();
          onFocus?.(e);
        }}
      />
      {name && (
        <FormValue
          ref={setFormValueRef}
          name={name}
          form={props.form}
          disabled={disabled}
          value={toFormNumber(inputNumber)}
          resetValue={toFormNumber(
            toNumber(isControlled ? value : (defaultValue ?? '')),
          )}
        />
      )}
      <button
        type="button"
        onClick={handleButtonClick(step)}
        className={styles.button}
        disabled={disabled || props.readOnly || currentNumber >= max}
        aria-label={t('counter.increase')}
        tabIndex={-1}
      >
        {increaseIcon ?? <IoIosAdd aria-hidden />}
      </button>
    </div>
  );
}

export function useCounterState(
  initialValue: number | string = '',
): Pick<CounterProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback(
    (e: CounterChangeEvent) => setValue(e.target.value),
    [],
  );
  return {
    value,
    onChange,
  };
}

function isTouchDevice() {
  try {
    document.createEvent('TouchEvent');
    return true;
  } catch {
    return false;
  }
}

// A number, or the start of one, like "-", "1." or "0,5".
const PARTIAL_NUMBER = /^-?\d*([.,]\d*)?$/;

// The same, with only the given decimal marks.
function partialNumber(decimalMarks: string[]) {
  return new RegExp(`^-?\\d*([${decimalMarks.join('')}]\\d*)?$`);
}

function toNumber(value: string | number | readonly string[] | undefined) {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return NaN;
  }
  return Number(value.replace(',', '.'));
}

function decimals(value: number) {
  return (plainNumber(value).split('.')[1] ?? '').length;
}

// Adds without float errors, so 0.1 + 0.2 gives 0.3.
function addStep(value: number, step: number) {
  const precision = Math.max(decimals(value), decimals(step));
  // toFixed accepts at most 100 decimal places.
  const sum = value + step;
  return precision > 100 ? sum : Number(sum.toFixed(precision));
}

// The number, or the start of one, like "-" or ".", while the user types.
function toNumberOrText(value: string | number): string | number {
  const numberValue = toNumber(value);
  if (isNaN(numberValue)) {
    return typeof value === 'string' && PARTIAL_NUMBER.test(value) ? value : '';
  }
  return numberValue;
}

function clampValue(
  value: string | number,
  min: number,
  max: number,
): string | number {
  const numberValue = toNumberOrText(value);
  if (typeof numberValue === 'string') {
    return numberValue;
  }
  return Math.max(min, Math.min(max, numberValue));
}
