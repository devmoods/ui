import { type FieldProps, type StringSchema, useSchemaWidget } from '..';

// yyyy-MM-dd
type DateValue = string | null;

export interface DateWidgetProps extends FieldProps<StringSchema, DateValue> {}

export function DateWidget(props: DateWidgetProps) {
  const { onBlur, onChange, error, schema, id, name, value, disabled } =
    useSchemaWidget<StringSchema>(props);

  return (
    <div data-has-error={!!error}>
      <label htmlFor={id}>{schema.title}</label>
      <input
        type="date"
        name={name}
        id={id}
        aria-invalid={!!error}
        autoComplete="off"
        value={value || ''}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
      />
      <p>{schema.description}</p>
    </div>
  );
}
