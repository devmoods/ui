import {
  useEffect,
  useRef,
  useState,
  type ChangeEventHandler,
  type KeyboardEventHandler,
} from 'react';

import { type FieldProps, type NumberSchema, useSchemaWidget } from '..';

export interface NumberWidgetProps extends FieldProps<NumberSchema> {}

export function NumberWidget(props: NumberWidgetProps) {
  const {
    $bitiforms,
    onBlur,
    onChange,
    error,
    schema,
    id,
    name,
    value,
    disabled,
  } = useSchemaWidget<NumberSchema>(props);

  const [inputValue, setInputValue] = useState<string | number>(value ?? '');
  const parsedValueRef = useRef(value);

  useEffect(() => {
    if (!Object.is(value, parsedValueRef.current)) {
      setInputValue(value ?? '');
      parsedValueRef.current = value;
    }
  }, [value]);

  const handleChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    const rawValue = event.currentTarget.value;
    const parsedValue = toNumber(rawValue);
    setInputValue(rawValue);
    parsedValueRef.current = parsedValue;
    onChange({ target: { name, value: parsedValue } });
  };

  const minimum = schema.minimum ?? 0;
  const maximum = schema.maximum ?? Number.MAX_SAFE_INTEGER;

  const handleKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
    const targetName = e.currentTarget.name;

    switch (e.key) {
      case 'ArrowDown': {
        return onChange({
          target: {
            name: targetName,
            value: Math.max(+value! - 1, minimum),
          },
        });
      }

      case 'ArrowUp': {
        return onChange({
          target: {
            name: targetName,
            value: Math.min(+value! + 1, maximum),
          },
        });
      }
    }
  };

  return (
    <div data-has-error={!!error}>
      <label htmlFor={id}>{schema.title}</label>
      <input
        type="tel"
        inputMode="numeric"
        pattern="-?[0-9]*"
        id={id}
        name={name}
        autoComplete="off"
        placeholder={$bitiforms.placeholder}
        aria-invalid={!!error}
        autoFocus={$bitiforms.autoFocus}
        value={inputValue}
        onBlur={() => {
          setInputValue(parsedValueRef.current ?? '');
          onBlur();
        }}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        min={minimum}
        max={maximum}
        disabled={disabled}
      />
      <p>{schema.description}</p>
    </div>
  );
}

function toNumber(value: string) {
  let filtered = value;

  // If the user paste 1300,50 we strip it
  // so it becomes 1300 instead of 130050;
  const commaIndex = value.lastIndexOf(',');

  if (commaIndex > -1) {
    filtered = filtered.slice(0, commaIndex);
  }

  filtered = filtered.replace(/\D+/g, '');

  if (filtered.trim() === '') {
    return null;
  }

  // Avoid large numbers
  const capped = filtered.slice(0, 15);

  const numberValue = parseInt(capped, 10);
  return value.trimStart().startsWith('-') ? -numberValue : numberValue;
}
