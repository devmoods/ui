import { type ChangeEvent } from 'react';

import { Description } from './Description';
import {
  Checkbox,
  FieldSet,
  Legend,
  Stack,
  TextErrorMessage,
} from '../../index.js';
import {
  type ArraySchema,
  type BooleanSchema,
  type ErrorMessage,
  type Errors,
  type FieldProps,
  type ObjectSchema,
  type Schema,
  type StringSchema,
  hasErrors,
  invariant,
  isArraySchema,
  isBooleanSchema,
  isObjectSchema,
  isStringSchema,
  joinErrors,
  orderProperties,
  useRevealErrors,
} from '../index.js';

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
  path,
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
    <FieldSet
      aria-labelledby={`${id}-legend`}
      data-bitiforms-checkboxgroup
      data-field-path={path}
    >
      {schema.title && <Legend id={`${id}-legend`}>{schema.title}</Legend>}
      {schema.description && (
        <Description id={`${id}_description`}>{schema.description}</Description>
      )}

      <Stack spacing="s">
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
            <Checkbox
              id={`${id}_${enumValue}`}
              key={enumValue}
              checked={checked}
              value={enumValue!}
              error={showError ? !!error : undefined}
              onChange={handleChange(enumValue)}
              onBlur={handleBlur}
              disabled={disabled}
            >
              {label}
            </Checkbox>
          );
        })}
      </Stack>

      {showError && groupErrors.length > 0 && (
        <TextErrorMessage role="alert">
          {joinErrors(groupErrors, texts)}
        </TextErrorMessage>
      )}
    </FieldSet>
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
    const options: [string, string][] = [];
    for (let i = 0; i < schema.items.enum.length; i++) {
      options.push([
        schema.items.enum[i]!,
        (schema.items.$enumNames?.[i] || schema.items.enum[i])!,
      ]);
    }
    return options;
  }

  if (isObjectSchema(schema)) {
    return orderProperties(
      Object.keys(schema.properties || {}),
      (schema.$bitiforms || {}).propertyOrder,
    ).map((property) => [property, schema.properties![property].title]);
  }

  return [];
}
