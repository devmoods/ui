import {
  type FieldProps,
  type Schema,
  type StringSchema,
  useSchemaWidget,
} from '..';

const FORMAT_MAP: { [key: string]: string } = {
  email: 'email',
};

function resolveInputType(schema: Schema) {
  if (schema.type === 'string' && schema.format) {
    return FORMAT_MAP[schema.format] || 'text';
  }

  return 'text';
}

export interface TextInputWidgetProps extends FieldProps<
  StringSchema,
  string | null
> {}

export function TextInputWidget(widgetProps: TextInputWidgetProps) {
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
  } = useSchemaWidget(widgetProps);

  return (
    <div data-error={!!error} data-disabled={disabled}>
      {schema.title && <label htmlFor={id}>{schema.title}</label>}
      <input
        type={resolveInputType(schema)}
        id={id}
        name={name}
        placeholder={$bitiforms.placeholder}
        autoFocus={$bitiforms.autoFocus}
        value={value || ''}
        onBlur={onBlur}
        onChange={onChange}
        disabled={disabled}
        aria-describedby={schema.description ? `${id}_description` : undefined}
        aria-invalid={!!error}
        // Todo: Support multiple modes
        autoComplete={$bitiforms.autoComplete === false ? 'off' : 'on'}
      />
      {schema.description && (
        <p id={`${id}_description`}>{schema.description}</p>
      )}
      {error && <div role="alert">{error}</div>}
    </div>
  );
}
