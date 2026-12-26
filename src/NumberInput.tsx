import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEventHandler,
  type FocusEventHandler,
  type KeyboardEventHandler,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react';
import { flushSync } from 'react-dom';

import { FormValue } from './FormValue';
import { Input, type InputProps } from './Input';
import {
  NUMERIC,
  numberStyleFor,
  type NumberStyle,
  plainNumber,
  toFormNumber,
} from './numberStyle';
import { isDisabledField } from './useDisabledField';
import { isResetting, useFormReset } from './useFormReset';
import { useLocaleProp } from './useLocaleProp';
import { useTextBeforeHydration } from './useTextBeforeHydration';
import {
  type ComponentWithAs,
  type PropsWithAs,
  useForkedRef,
  withAs,
} from './utils';

const InputWithFormValue = Input as ComponentWithAs<
  InputProps & { formValue?: ReactNode },
  'input'
>;

/** The element NumberInput renders: a textarea with `multiline`. */
export type NumberInputField = HTMLInputElement | HTMLTextAreaElement;

export interface NumberInputProps<
  Field extends NumberInputField = HTMLInputElement,
> {
  error?: ReactNode;
  hint?: ReactNode;
  label?: ReactNode;
  size?: string | number;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
  /**
   * How numbers are typed and shown, like `nb` for `1 234,5`. Defaults to
   * the `LocaleProvider` locale. Without a locale, `,` and `.` are both
   * decimal marks.
   */
  locale?: string;
  /** The smallest number. Leaving the field clamps to it. */
  min?: number | string;
  /** The largest number. Leaving the field clamps to it. */
  max?: number | string;
  /**
   * Called with the number when it changes: when the user types, and when
   * leaving the field clamps it to `min` or `max`.
   */
  onChange?: (event: NumberInputChangeEvent<Field>) => void;
}

/**
 * What `onChange` gets. Not a DOM event: `value` is the number as
 * JavaScript text, like `1.5` for `1,5` in `nb`, or `''` for an empty field
 * or partial input such as "-". The text in the field is `field.value`.
 * When leaving the field clamps the number, the field already shows the
 * clamped text.
 */
export interface NumberInputChangeEvent<
  Field extends NumberInputField = NumberInputField,
> {
  target: { name: string; value: string };
  /** The same as `target`, like on a React event. */
  currentTarget: { name: string; value: string };
  /**
   * The field itself, for `checkValidity()`, `form` and the like. A
   * textarea with `multiline`.
   */
  field: Field;
}

// Without a locale, `,` and `.` are both decimal marks, so `1,5` and `1.5`
// are 1.5. Spaces are left out, and a minus may come first. Text with more
// than one mark, like `1,234.5`, or with other characters, like `1e5` or
// `12:30`, is not read, so it never becomes another number.
const readWithoutLocale = (text: string) => {
  const negative = text.startsWith('-');
  const digits = (negative ? text.slice(1) : text).replace(/\s/g, '');
  // The mark and the digits after it are one group, so a long text that
  // is not a number is turned down at once.
  if (!/^[0-9]*(?:[,.][0-9]*)?$/.test(digits)) {
    return '';
  }
  const numberValue = parseFloat(digits.replace(',', '.'));
  if (!Number.isFinite(numberValue)) {
    return '';
  }
  return negative ? -numberValue : numberValue;
};

/** Reads typed text as a number, or gives `''` for text that is not one. */
const readNumber = (value: string, style: NumberStyle | undefined) => {
  // A minus sign (−) from formatted text counts as `-`.
  const text = value.trim().replace(/\u2212/g, '-');
  if (text === '') {
    return '';
  }
  if (!style) {
    return readWithoutLocale(text);
  }
  // A decimal mark at the end is still being typed, like `1 234,`. Not when
  // there is one before it, like `1,5,`. A `1.` in `nb` is read as it is.
  const marks = style.dotToo ? [style.decimal, '.'] : [style.decimal];
  const rest = text.slice(0, -1);
  const typing =
    /\d$/.test(rest) &&
    text.at(-1) === style.decimal &&
    !marks.some((mark) => rest.includes(mark));
  const numberValue = style.read(typing ? rest : text);
  return numberValue != null && Number.isFinite(numberValue) ? numberValue : '';
};

/**
 * Reads `value` or `defaultValue` from the parent. A JavaScript number as
 * text, like the `1.5` that `onChange` gives, is read in every locale.
 */
const readValue = (value: unknown, style: NumberStyle | undefined) => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : '';
  }
  const text = `${value ?? ''}`.trim();
  if (NUMERIC.test(text)) {
    const number = Number(text);
    return Number.isFinite(number) ? number : '';
  }
  return readNumber(text, style);
};

/** Writes a number with the locale's decimal mark, without groups. */
const formatNumber = (value: number, style: NumberStyle | undefined) =>
  style ? plainNumber(value).replace('.', style.decimal) : plainNumber(value);

/**
 * The text to show for `value` or `defaultValue`. A JavaScript number gets
 * the locale's decimal mark, and `NaN` an empty field. Number text with an
 * exponent is written in plain digits. Other text is shown as it is.
 */
const valueText = (value: unknown, style: NumberStyle | undefined) => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? formatNumber(value, style) : '';
  }
  const text = `${value ?? ''}`;
  if (!NUMERIC.test(text.trim())) {
    return text;
  }
  // A number with an exponent, like the `1e-7` that `onChange` gives for
  // `0.0000001`, is written in plain digits, as the field does not take it.
  const numberValue = Number(text);
  if (/e/i.test(text) && Number.isFinite(numberValue)) {
    return formatNumber(numberValue, style);
  }
  return style ? text.replace('.', style.decimal) : text;
};

/**
 * The `pattern` for form validation. With a locale it matches the same text
 * as `readNumber`, so text the field can not read, like `1,5` in `en-US`,
 * makes the field `:invalid`.
 */
const patternFor = (style: NumberStyle | undefined) => {
  if (!style) {
    return '[\\-\\u2212]?[0-9\\s]*([.,][0-9]*)?';
  }
  const marks = `[${style.dotToo ? `${style.decimal}.` : style.decimal}]`;
  const plain = `([0-9]+(${marks}[0-9]*)?|${marks}[0-9]+)([eE][+\\-]?[0-9]+)?`;
  const grouped = `[0-9]{1,3}([${style.groups}][0-9]{3})+([${style.decimal}][0-9]*)?`;
  const number = style.groups ? `(${plain}|${grouped})` : plain;
  return `\\s*[+\\-\\u2212]?${number}\\s*`;
};

const parseLimit = (value?: number | string) => {
  if (value == null || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const NumberInputBase = withAs<
  NumberInputProps<NumberInputField> & { multiline?: boolean },
  'input'
>(
  ({
    value,
    defaultValue,
    onChange,
    onBlur,
    onKeyDown,
    min: initialMinimum,
    max: initialMaximum,
    locale: localeProp,
    name,
    ref,
    ...props
  }) => {
    const minLimit = parseLimit(initialMinimum);
    const maxLimit = parseLimit(initialMaximum);
    const minimum = minLimit ?? 0;
    const maximum = maxLimit ?? Number.MAX_SAFE_INTEGER;
    // Only a valid `min` from the user limits the number. Without one,
    // negative numbers can be typed.
    const allowsNegative = minLimit == null || minLimit < 0;

    const locale = useLocaleProp(localeProp);
    const style = locale ? numberStyleFor(locale) : undefined;

    const [text, setText] = useState(() =>
      valueText(value ?? defaultValue, style),
    );
    const previousValueRef = useRef(value);
    const [, rerender] = useReducer((count: number) => count + 1, 0);
    // Set when the user leaves the field or presses Enter with text that is
    // not a number. Cleared when the text is a number again, so half-typed
    // numbers like `1,2` on the way to `1,234` are not marked.
    const [checked, setChecked] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const forkedRef = useForkedRef(ref, inputRef);
    const setFormValueRef = useRef<(value: string) => void>(null);

    // Without `value`, a form reset goes back to `defaultValue`. With
    // `value`, the field shows the parent's value again, also when it did
    // not change, like `''` under kept text `5x`. In both, the field is not
    // marked invalid again until the user leaves it. The browser shows the
    // text at once, so a form read right after the reset gets it.
    const controlled = value != null;
    const resetText = valueText(controlled ? value : defaultValue, style);
    const resets = useFormReset(
      inputRef,
      () => {
        setText(resetText);
        setChecked(false);
      },
      true,
      resetText,
    );

    // When the locale changes, write the typed number in the new locale.
    const [previousStyle, setPreviousStyle] = useState(style);
    if (previousStyle !== style) {
      setPreviousStyle(style);
      const typedValue = readNumber(text, previousStyle);
      if (typedValue !== '') {
        setText(formatNumber(typedValue, style));
      }
    }

    useEffect(() => {
      // Only follow `value` when it changes, so `defaultValue` is kept.
      if (value === previousValueRef.current) {
        return;
      }
      previousValueRef.current = value;
      // Keep partial input such as "-" and "-0," when the parent echoes the
      // number it got.
      setText((currentText) =>
        readNumber(currentText, style) === readValue(value, style)
          ? currentText
          : valueText(value, style),
      );
    }, [value, style]);

    // A controlled field shows the typed text only while it means the same
    // number as `value`. When the parent changes or rejects the number, show
    // the parent's value.
    const shownText =
      controlled && readNumber(text, style) !== readValue(value, style)
        ? valueText(value, style)
        : text;

    // Text the user typed that is not a number, like `5x`, or `1,5` in
    // `en-US`. It is kept so the user can fix it, so the field must show
    // that the app gets no number. This does not rely on `pattern`, so it
    // also works in a `noValidate` form and in a textarea. Not with the
    // `disabled` or `readOnly` prop, as the user can not change the text. Kept between renders, as reading long
    // text that is not a number can be slow.
    const shownNumber = useMemo(
      () => readNumber(shownText, style),
      [shownText, style],
    );
    const notANumber = checked && /\d/.test(shownText) && shownNumber === '';
    if (checked && !notANumber) {
      setChecked(false);
    }
    const unreadable = notANumber && !props.readOnly && !props.disabled;

    const emitChange = (field: HTMLInputElement, parsedValue: number | '') => {
      // Before onChange, so a form that is read there has the new number.
      setFormValueRef.current?.(toFormNumber(parsedValue));
      // From the prop, as the field itself has no name.
      const target = { name: name ?? '', value: `${parsedValue}` };
      onChange?.({ target, currentTarget: target, field });
    };

    const typeText = (field: HTMLInputElement, typedText: string) => {
      setText(typedText);
      emitChange(field, readNumber(typedText, style));
    };

    const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
      typeText(e.currentTarget, e.currentTarget.value);
    };

    const handleBlur: FocusEventHandler<HTMLInputElement> = (e) => {
      const field = e.currentTarget;
      // The user can not change a read-only or disabled field, so leaving
      // it must not change it either.
      if (
        !props.readOnly &&
        !props.disabled &&
        !isDisabledField(field) &&
        !isResetting(resets, () => fixText(field))
      ) {
        fixText(field);
      }
      onBlur?.(e);
    };

    useTextBeforeHydration(
      inputRef,
      shownText,
      (typedText) => typeText(inputRef.current!, typedText),
      () => fixText(inputRef.current!),
    );

    // Enter can send the form, so the number is fixed first, like on blur.
    // At once, so the form gets the fixed text.
    const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
      onKeyDown?.(e);
      if (
        e.key === 'Enter' &&
        !e.defaultPrevented &&
        !e.nativeEvent.isComposing &&
        !props.readOnly &&
        !props.disabled &&
        !isDisabledField(e.currentTarget)
      ) {
        const field = e.currentTarget;
        flushSync(() => fixText(field));
      }
    };

    // Clamps the typed number to min and max, and writes it in the locale.
    const fixText = (field: HTMLInputElement) => {
      const parsedValue = readNumber(shownText, style);
      if (typeof parsedValue === 'number') {
        // Only finite limits passed in by the user are enforced. The default
        // minimum of 0 is not, so negative numbers still work.
        const clampedValue = Math.min(
          maxLimit ?? Infinity,
          Math.max(minLimit ?? -Infinity, parsedValue),
        );
        const fixedText = formatNumber(clampedValue, style);
        if (clampedValue !== parsedValue) {
          // The field shows the clamped text before onChange, so
          // validation there sees it. The next render keeps it, or puts
          // back the parent's value when the parent did not take it.
          field.value = fixedText;
          emitChange(field, clampedValue);
          rerender();
        }
        setText(fixedText);
      } else if (!/\d/.test(shownText)) {
        // Partial input like "-" is cleared.
        setText('');
      } else {
        // Text with digits is kept, like `1,5` in `en-US`, so the user can
        // fix it. `unreadable` marks it invalid, with `aria-invalid` and the
        // error style.
        setChecked(true);
      }
    };

    const isTextarea = Boolean(
      props.multiline || (props as { as?: unknown }).as === 'textarea',
    );

    return (
      <InputWithFormValue
        // Input-only attributes are invalid on a <textarea>.
        {...(!isTextarea && {
          type: 'tel',
          pattern: patternFor(style),
          min: minimum,
          max: maximum,
        })}
        // The decimal keypad on iPhones has no minus key. When a negative
        // number is allowed, show the full keyboard instead.
        inputMode={allowsNegative ? 'text' : 'decimal'}
        autoComplete="off"
        value={shownText}
        onChange={handleChange}
        onBlur={handleBlur}
        {...props}
        // The app's own `aria-invalid` can not hide that the text is not a
        // number. An `error` prop wins in Input.
        aria-invalid={unreadable || props['aria-invalid']}
        onKeyDown={handleKeyDown}
        ref={forkedRef}
        formValue={
          name && (
            <FormValue
              ref={setFormValueRef}
              name={name}
              form={props.form}
              disabled={props.disabled}
              value={toFormNumber(shownNumber)}
              resetValue={toFormNumber(
                readValue(controlled ? value : defaultValue, style),
              )}
            />
          )
        }
      />
    );
  },
);

/**
 * With `multiline` or `as="textarea"`, NumberInput renders a textarea, so
 * the ref, the events and `field` are for a textarea.
 */
type MultilineNumberInput = (
  props: PropsWithAs<
    NumberInputProps<HTMLTextAreaElement> &
      ({ multiline: true } | { as: 'textarea'; multiline?: boolean }),
    'textarea'
  >,
) => ReactElement;

/**
 * With a `multiline` that is only known when the app runs, like
 * `multiline={fromSettings}`, the field can be either, so the ref, the
 * events and `field` are for both.
 */
type EitherNumberInput = <Multiline extends boolean>(
  props: { multiline: Multiline } & (boolean extends Multiline
    ? NumberInputProps<NumberInputField> &
        Omit<EitherFieldProps, keyof NumberInputProps | 'as'> & {
          as?: 'input';
          ref?: Ref<NumberInputField>;
        }
    : never),
) => ReactElement;

// The attributes an input and a textarea both have.
type EitherFieldProps = Pick<
  TextareaHTMLAttributes<NumberInputField>,
  keyof TextareaHTMLAttributes<NumberInputField> &
    keyof InputHTMLAttributes<NumberInputField>
>;

/** Without `multiline`, an input. */
type SingleLineNumberInput = (
  props: PropsWithAs<
    NumberInputProps<HTMLInputElement> & { multiline?: false },
    'input'
  >,
) => ReactElement;

// The textarea signature is first. `ComponentProps<typeof NumberInput>`
// reads the last one, so it stays the props of a single line field. The
// one for a `multiline` boolean takes only a boolean, not `true`, `false`
// or no `multiline`, so it never picks the types for the other two.
export const NumberInput = NumberInputBase as unknown as MultilineNumberInput &
  EitherNumberInput &
  SingleLineNumberInput;
