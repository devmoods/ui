import { type ComponentProps } from 'react';

import { Input } from '../../Input';
import {
  type FieldProps,
  type Schema,
  type StringSchema,
  useSchemaWidget,
} from '../index.js';

const FORMAT_MAP: { [key: string]: string } = {
  email: 'email',
};

function resolveInputType(schema: Schema) {
  if (schema.type === 'string' && schema.format) {
    return FORMAT_MAP[schema.format] || 'text';
  }

  return 'text';
}

export type TextInputWidgetProps = FieldProps<StringSchema, string | null> &
  ComponentProps<typeof Input>;

export function TextInputWidget({
  type,
  endAdornment,
  ...props
}: TextInputWidgetProps) {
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
  } = useSchemaWidget(props);

  const resolvedInputType = resolveInputType(schema);

  return (
    <Input
      data-field-path={props.path}
      type={type || resolvedInputType}
      id={id}
      name={name}
      placeholder={$bitiforms.placeholder}
      error={error}
      label={schema.title}
      autoFocus={$bitiforms.autoFocus}
      hint={schema.description}
      value={value ?? ''}
      onBlur={onBlur}
      onChange={onChange}
      disabled={disabled}
      endAdornment={endAdornment}
      {...$bitiforms.widgetProps}
      autoComplete={
        typeof $bitiforms.autoComplete === 'string'
          ? $bitiforms.autoComplete
          : $bitiforms.autoComplete === false
            ? 'off'
            : 'on'
      }
    />
  );
}
