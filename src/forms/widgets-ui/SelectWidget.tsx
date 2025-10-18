import { Select } from '../../Select';
import {
  type FieldProps,
  type StringSchema,
  useEnumeration,
  useSchemaWidget,
} from '../index.js';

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
    <Select
      data-field-path={props.path}
      id={id}
      name={name}
      label={schema.title}
      autoFocus={$bitiforms.autoFocus}
      error={error}
      hint={schema.description}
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
    </Select>
  );
}
