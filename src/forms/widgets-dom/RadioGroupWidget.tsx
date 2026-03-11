import { Fragment } from 'react/jsx-runtime';

import { Description } from './Description';

import {
  type FieldProps,
  type PrimitiveSchema,
  useEnumeration,
  useSchemaWidget,
} from '..';

export interface RadioGroupWidgetProps extends FieldProps<PrimitiveSchema> {}

export function RadioGroupWidget(widgetProps: RadioGroupWidgetProps) {
  const { values, fromSchemaValue, toSchemaValue } = useEnumeration(
    widgetProps.schema,
  );

  const { onBlur, onChange, schema, id, error, name, value, disabled } =
    useSchemaWidget(widgetProps, toSchemaValue);

  return (
    <div aria-labelledby={`${id}-legend`}>
      {schema.title && <legend id={`${id}-legend`}>{schema.title}</legend>}

      {schema.description && (
        <Description id={`${id}_description`}>{schema.description}</Description>
      )}

      <div>
        {values.map(([optionValue, optionLabel]) => (
          <Fragment key={optionValue}>
            <label>
              <input
                name={name}
                type="radio"
                disabled={disabled || false}
                value={optionValue}
                checked={fromSchemaValue(value) === optionValue}
                onChange={onChange}
                onBlur={onBlur}
              />{' '}
              {optionLabel}
            </label>
          </Fragment>
        ))}
      </div>
      {error && (
        <div role="alert">
          {widgetProps.texts?.['errors.radiogroup.required']}
        </div>
      )}
    </div>
  );
}
