import { type KeyboardEventHandler } from 'react';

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
  } = useSchemaWidget<NumberSchema>(props, toNumber);

  const minimum = schema.minimum || 0;
  const maximum = schema.maximum || Number.MAX_SAFE_INTEGER;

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
        pattern="[0-9]*"
        id={id}
        name={name}
        autoComplete="off"
        placeholder={$bitiforms.placeholder}
        aria-invalid={!!error}
        autoFocus={$bitiforms.autoFocus}
        value={value == null || (value as any) === '' ? '' : (value as any)}
        onBlur={onBlur}
        // @ts-expect-error string vs number
        onChange={onChange}
        onKeyDown={handleKeyDown}
        min={minimum}
        max={maximum}
        disabled={disabled}
      />
      <p>{schema.description}</p>
    </div>
  );
}

function toNumber(value: string | number) {
  if (typeof value === 'number') {
    return value;
  }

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

  return parseInt(capped, 10);
}
