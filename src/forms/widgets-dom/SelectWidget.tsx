import { type FieldProps, type StringSchema } from '../types';
import { useEnumeration } from '../useEnumeration';
import { useSchemaWidget } from '../useSchemaWidget';

export interface SelectWidgetProps extends FieldProps<StringSchema> {}

export function SelectWidget(props: SelectWidgetProps) {
  const { values, fromSchemaValue, toSchemaValue } = useEnumeration(
    props.schema,
  );

  const {
    id,
    name,
    $bitiforms,
    error,
    schema,
    onChange,
    onBlur,
    value,
    disabled,
  } = useSchemaWidget(props, toSchemaValue);

  return (
    <div data-field-error={error}>
      {schema.title && <label htmlFor={id}>{schema.title}</label>}
      <select
        id={id}
        name={name}
        autoFocus={$bitiforms.autoFocus}
        value={fromSchemaValue(value)}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
      >
        {values.map(([optionValue, label]) => (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        ))}
      </select>
      {schema.description && <p>{schema.description}</p>}
    </div>
  );
}
