import { memo, useCallback } from 'react';

import { useUpdateValues } from './context';
import { Field } from './Field';
import {
  type FieldProps,
  type ObjectSchema,
  type Schema,
  type SchemaValueType,
} from './types';
import { orderProperties } from './utils';

export interface ObjectFieldProps<
  T extends ObjectSchema,
> extends FieldProps<T> {}

export function ObjectField<T extends ObjectSchema>({
  id,
  name,
  path,
  value,
  schema,
  errors,
  disabled,
  texts,
}: ObjectFieldProps<T>) {
  const updateValues = useUpdateValues<SchemaValueType<T>>(path);

  const handleChange = useCallback(
    (subField: string, subFieldValue: unknown) => {
      updateValues((values) => {
        return {
          ...values,
          [subField]: subFieldValue,
        };
      });
    },
    [updateValues],
  );

  const $bitiforms = schema.$bitiforms || {};
  const properties = schema.properties || {};

  return (
    <div data-bitiforms-object role="group" data-field-path={path}>
      {schema.title && (
        <legend data-bitiforms-object-title>{schema.title}</legend>
      )}

      {schema.description && (
        <div data-bitiforms-object-description>{schema.description}</div>
      )}

      <div data-bitiforms-object-fields>
        {orderProperties(Object.keys(properties), $bitiforms.propertyOrder).map(
          (field) => {
            const fieldName = `${name}_${field}`;
            return (
              <ObjectFieldProxy
                path={`${path}/${field}`}
                key={fieldName}
                field={field}
                schema={properties[field]}
                value={value[field]}
                id={`${id}_${field}`}
                errors={errors[field]}
                name={fieldName}
                onChange={handleChange}
                disabled={disabled}
                texts={texts}
              />
            );
          },
        )}
      </div>
    </div>
  );
}

interface ObjectFieldProxyProps extends Omit<FieldProps<Schema>, 'onChange'> {
  field: string;
  onChange: (subField: string, subFieldValue: any) => void;
}

const ObjectFieldProxy = memo(function ObjectFieldProxy({
  field,
  onChange,
  ...props
}: ObjectFieldProxyProps) {
  return <Field {...props} onChange={(e) => onChange(field, e.target.value)} />;
});
