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
  const numberValue = parseFloat(value.replace(/[^0-9,.]/g, ''));
  if (isNaN(numberValue)) {
    return '';
  }
  return value.trimStart().startsWith('-') ? -numberValue : numberValue;
};

export const NumberInput = withAs<NumberInputProps, 'input'>(
  ({
    value,
    onChange,
    onBlur,
    min: initialMinimum,
    max: initialMaximum,
    ...props
  }) => {
    const minimum = +(initialMinimum ?? 0);
    const maximum = +(initialMaximum || Number.MAX_SAFE_INTEGER);

    const [inputValue, setInputValue] = useState<typeof value>(value ?? '');
    const parsedValueRef = useRef<number | ''>(parseNumber(`${value ?? ''}`));

    useEffect(() => {
      // Keep partial input such as "-" and "-0." when the parent echoes its value.
      if (`${value ?? ''}` !== `${parsedValueRef.current}`) {
        setInputValue(`${value ?? ''}`);
        parsedValueRef.current = parseNumber(`${value ?? ''}`);
      }
    }, [value]);

    const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
      const eventValue = e.currentTarget.value;
      setInputValue(eventValue);
      const parsedValue = parseNumber(eventValue);
      parsedValueRef.current = parsedValue;

      const event = new Event('change');
      Object.defineProperty(event, 'target', {
        writable: false,
        value: { name: e.target.name, value: `${parsedValue}` },
      });
      onChange?.(event as unknown as ChangeEvent<HTMLInputElement>);
    };

    const handleBlur: FocusEventHandler<HTMLInputElement> = (e) => {
      if (typeof parsedValueRef.current === 'number') {
        setInputValue(`${parsedValueRef.current}`);
      } else {
        setInputValue('');
      }
      onBlur?.(e);
    };

    return (
      <Input
        type="tel"
        inputMode="numeric"
        pattern="-?[0-9]*([.,][0-9]*)?"
        autoComplete="off"
        value={inputValue}
        onChange={handleChange}
        onBlur={handleBlur}
        min={minimum}
        max={maximum}
        {...props}
      />
    );
  },
);
