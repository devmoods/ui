import { useRevealErrors } from './context';
import { joinErrors } from './errors';
import {
  type FieldChangeEvent,
  type FieldProps,
  type PrimitiveSchema,
  type Schema,
  type SchemaValueType,
} from './types';

type ToValue<TSchema extends Schema> = (x: any) => SchemaValueType<TSchema>;

const defaultToValue: ToValue<Schema> = (x) => x;

export function useSchemaWidget<TSchema extends PrimitiveSchema>(
  props: FieldProps<TSchema>,
  toValue: ToValue<TSchema> = defaultToValue,
) {
  const name = props.name;
  const revealErrors = useRevealErrors();

  const onBlur = () => {
    revealErrors.enable();
  };

  const onChange = (e: FieldChangeEvent<SchemaValueType<TSchema>>) => {
    const value = toValue(e.target.value);

    props.onChange({
      target: {
        name,
        value,
      },
    });
  };

  const error = revealErrors.value
    ? joinErrors(props.errors, props.texts)
    : undefined;

  return {
    onBlur,
    onChange,
    error,
    schema: props.schema,
    $bitiforms: props.schema.$bitiforms || {},
    id: props.id,
    name: props.name,
    value: props.value,
    disabled: props.disabled,
  };
}
