import { NumberInput } from '../../NumberInput';
import {
  type FieldProps,
  type NumberSchema,
  useSchemaWidget,
} from '../index.js';

export interface NumberWidgetProps extends FieldProps<NumberSchema> {
  suffix?: string;
}

export function NumberWidget({
  suffix = '',
  ...widgetProps
}: NumberWidgetProps) {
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
  } = useSchemaWidget<NumberSchema>(widgetProps, parseNumber);

  return (
    <NumberInput
      data-field-path={widgetProps.path}
      id={id}
      name={name}
      placeholder={$bitiforms.placeholder}
      error={error}
      label={schema.title}
      autoFocus={$bitiforms.autoFocus}
      {...$bitiforms.widgetProps}
      hint={schema.description}
      value={value == null || (value as any) === '' ? '' : (value as any)}
      onBlur={onBlur}
      onChange={(e) => {
        onChange({
          target: {
            name: e.target.name,
            // TODO: Fix this conversion
            value: e.target.value as any,
          },
        });
      }}
      min={schema.minimum}
      max={schema.maximum}
      disabled={disabled}
      endAdornment={suffix}
    />
  );
}

const parseNumber = (value: string) => {
  if (value.trim() === '') {
    return null;
  }
  const numberValue = parseFloat(value.replace(/[^0-9,.]/g, ''));
  /* v8 ignore next 3 */
  if (isNaN(numberValue)) {
    return null;
  }
  return numberValue;
};
