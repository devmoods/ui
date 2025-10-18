import { type ChangeEvent } from 'react';

import {
  type ArraySchema,
  type BooleanSchema,
  type ErrorMessage,
  type Errors,
  type FieldProps,
  type ObjectSchema,
  type Schema,
  type StringSchema,
  getEnumValueAndLabel,
  hasErrors,
  invariant,
  isArraySchema,
  isBooleanSchema,
  isObjectSchema,
  isStringSchema,
  joinErrors,
  orderProperties,
  useRevealErrors,
} from '..';
import { Description } from './Description';

export interface CheckboxGroupWidgetProps
  extends FieldProps<
    ArraySchema<StringSchema> | ObjectSchema<{ [key: string]: BooleanSchema }>
  > {}

export function CheckboxGroupWidget({
  onChange,
  id,
  name,
  value,
  errors,
  schema,
  texts,
  disabled,
}: CheckboxGroupWidgetProps) {
  const revealErrors = useRevealErrors();

  invariant(
    isValidSchema(schema),
    `CheckboxGroupWidget must be given a schema of type 'object' or 'array'. ${JSON.stringify(
      schema,
    )} given.`,
  );

  const handleChange = (item: string) => (e: ChangeEvent<HTMLInputElement>) => {
    if (isArraySchema(schema) && Array.isArray(value)) {
      return onChange({
        target: {
          name,
          value: addOrRemove(value, item, e.currentTarget.checked),
        },
      });
    }

    return onChange({
      target: {
        name,
        value: {
          ...value,
          [item]: e.currentTarget.checked,
        },
      },
    });
  };

  const handleBlur = () => {
    revealErrors.enable();
  };

  const showError = revealErrors.value;
  const groupErrors = getCheckboxGroupErrors(errors, schema);

  return (
    <div
      role="group"
      aria-labelledby={`${id}-legend`}
      data-bitiforms-checkboxgroup
    >
      {schema.title && <legend id={`${id}-legend`}>{schema.title}</legend>}
      {schema.description && (
        <Description id={`${id}_description`}>{schema.description}</Description>
      )}

      {getCheckboxGroupOptions(schema).map(([enumValue, label]) => {
        const checked = Array.isArray(value)
          ? value.includes(enumValue!)
          : value[enumValue] === true;

        const error = Array.isArray(value)
          ? !checked && groupErrors.length > 0
            ? 'invalid'
            : undefined
          : hasErrors((errors as Errors<ObjectSchema>)[enumValue])
            ? 'invalid'
            : undefined;

        return (
          <label key={enumValue}>
            <input
              type="checkbox"
              id={`${id}_${enumValue}`}
              key={enumValue}
              checked={checked}
              value={enumValue!}
              aria-invalid={showError ? !!error : undefined}
              onChange={handleChange(enumValue)}
              onBlur={handleBlur}
              disabled={disabled}
            />
            {label}
          </label>
        );
      })}

      {showError && groupErrors.length > 0 && (
        <div role="alert">{joinErrors(groupErrors, texts)}</div>
      )}
    </div>
  );
}

function getCheckboxGroupErrors(
  errors: Errors<Schema>,
  schema: Schema,
): ErrorMessage[] {
  if (!hasErrors(errors)) {
    return [];
  }

  if (isArraySchema(schema)) {
    return (errors as Errors<ArraySchema>).all;
  }

  return ['errors.checkboxGroup.invalid'];
}

function isValidSchema(schema: Schema) {
  return !!(
    (isArraySchema(schema) &&
      isStringSchema(schema.items) &&
      schema.items.enum) ||
    (isObjectSchema(schema) &&
      Object.values(schema.properties || {}).every(isBooleanSchema))
  );
}

function addOrRemove<T extends string | null | undefined>(
  array: T[],
  value: T,
  add: boolean,
) {
  const result = new Set(array);
  if (add) {
    return [...result.add(value)];
  }
  result.delete(value);
  return [...result];
}

/**
 * @private
 */
export function getCheckboxGroupOptions(
  schema: Schema,
): [string, string | null | undefined][] {
  if (
    isArraySchema(schema) &&
    isStringSchema(schema.items) &&
    schema.items.enum
  ) {
    return getEnumValueAndLabel(schema.items);
  }

  if (isObjectSchema(schema)) {
    return orderProperties(
      Object.keys(schema.properties || {}),
      (schema.$bitiforms || {}).propertyOrder,
    ).map((property) => [property, schema.properties![property].title]);
  }

  return [];
}
