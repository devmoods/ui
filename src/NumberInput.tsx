import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ChangeEventHandler,
  type FocusEventHandler,
  type ReactNode,
} from 'react';

import { Input } from './Input';
import { withAs } from './utils';

export interface NumberInputProps {
  error?: ReactNode;
  hint?: ReactNode;
  label?: ReactNode;
  size?: string | number;
  multiline?: boolean;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

const parseNumber = (value: string) => {
  if (value.trim() === '') {
    return '';
  }
  // A comma counts as a decimal point, as in many European locales.
  const numberValue = parseFloat(
    value.replace(/[^0-9,.]/g, '').replace(',', '.'),
  );
  if (isNaN(numberValue)) {
    return '';
  }
  return value.trimStart().startsWith('-') ? -numberValue : numberValue;
};

export const NumberInput = withAs<NumberInputProps, 'input'>(
  ({
    value,
    defaultValue,
    onChange,
    onBlur,
    min: initialMinimum,
    max: initialMaximum,
    ...props
  }) => {
    const minimum = +(initialMinimum ?? 0);
    const maximum = +(initialMaximum ?? Number.MAX_SAFE_INTEGER);

    const [text, setText] = useState(`${value ?? defaultValue ?? ''}`);
    const previousValueRef = useRef(value);

    useEffect(() => {
      // Only follow `value` when it changes, so `defaultValue` is kept.
      if (value === previousValueRef.current) {
        return;
      }
      previousValueRef.current = value;
      // Keep partial input such as "-" and "-0." when the parent echoes the
      // number it got.
      const nextText = `${value ?? ''}`;
      setText((currentText) =>
        parseNumber(currentText) === parseNumber(nextText)
          ? currentText
          : nextText,
      );
    }, [value]);

    // A controlled field shows the typed text only while it means the same
    // number as `value`. When the parent changes or rejects the number, show
    // the parent's value.
    const shownText =
      value != null && parseNumber(text) !== parseNumber(`${value}`)
        ? `${value}`
        : text;

    const emitChange = (name: string, parsedValue: number | '') => {
      const event = new Event('change');
      Object.defineProperty(event, 'target', {
        writable: false,
        value: { name, value: `${parsedValue}` },
      });
      onChange?.(event as unknown as ChangeEvent<HTMLInputElement>);
    };

    const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
      const eventValue = e.currentTarget.value;
      setText(eventValue);
      emitChange(e.target.name, parseNumber(eventValue));
    };

    const handleBlur: FocusEventHandler<HTMLInputElement> = (e) => {
      const parsedValue = parseNumber(shownText);
      if (typeof parsedValue === 'number') {
        // Only limits passed in by the user are enforced. The default
        // minimum of 0 is not, so negative numbers still work.
        const clampedValue = Math.min(
          initialMaximum != null ? maximum : Infinity,
          Math.max(initialMinimum != null ? minimum : -Infinity, parsedValue),
        );
        if (clampedValue !== parsedValue) {
          emitChange(e.target.name, clampedValue);
        }
        setText(`${clampedValue}`);
      } else {
        setText('');
      }
      onBlur?.(e);
    };

    return (
      <Input
        type="tel"
        inputMode="decimal"
        pattern="-?[0-9]*([.,][0-9]*)?"
        autoComplete="off"
        value={shownText}
        onChange={handleChange}
        onBlur={handleBlur}
        min={minimum}
        max={maximum}
        {...props}
      />
    );
  },
);
