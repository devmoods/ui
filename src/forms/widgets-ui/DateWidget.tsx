import { Input } from '../../Input';
import {
  type FieldProps,
  type StringSchema,
  useSchemaWidget,
} from '../index.js';

// yyyy-MM-dd
type DateValue = string | null;

export interface DateWidgetProps extends FieldProps<StringSchema, DateValue> {}

export function DateWidget(props: DateWidgetProps) {
  const {
    onBlur,
    onChange,
    error,
    schema,
    id,
    name,
    value,
    disabled,
    $bitiforms,
  } = useSchemaWidget<StringSchema>(props);

  return (
    <Input
      data-field-path={props.path}
      name={name}
      type="date"
      id={id}
      label={schema.title}
      hint={schema.description}
      error={error}
      value={value ?? ''}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      {...$bitiforms.widgetProps}
    />
  );
}
