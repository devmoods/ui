import { FORMAT_SANITIZERS } from './formats';
import { resolveSchema } from './validator';

import {
  type ArraySchema,
  type ObjectSchema,
  type Schema,
  type SchemaValueType,
  isArraySchema,
  isBooleanSchema,
  isIntegerSchema,
  isNullSchema,
  isNumberSchema,
  isObjectSchema,
  isStringSchema,
} from '../types';
import { guid } from '../utils';

/**
 * Recursively build a data structure defined by `schema`
 * based on `initialValue`.
 *
 * Properties missing in `initialValue` will be created based on
 * our default value inference algorithm.
 *
 * @see getDefaultValue
 */
export function populateValues<T extends Schema>(
  schema: T,
  initialValue: SchemaValueType<T> | undefined,
): SchemaValueType<T> {
  if (isObjectSchema(schema)) {
    const properties = schema.properties || {};
    const initialValues = (initialValue ||
      getDefaultValue(schema)) as SchemaValueType<ObjectSchema<any>>;

    return {
      ...initialValues,
      ...Object.keys(properties).reduce(
        (values, propertyName) => {
          values[propertyName] = populateValues(
            properties[propertyName],
            initialValues[propertyName],
          );
          return values;
        },
        {} as Record<string, unknown>,
      ),
    } as SchemaValueType<T>;
  }

  if (isArraySchema(schema)) {
    if (isObjectSchema(schema.items)) {
      const initialValues = (initialValue ||
        getDefaultValue(schema)) as SchemaValueType<
        ArraySchema<ObjectSchema<{}>>
      >;

      return initialValues.map((value) => {
        const updated = value || getDefaultValue(schema.items);
        return {
          ...updated,
          _id: updated._id == null ? guid() : updated._id,
          ...populateValues(
            resolveSchema(schema.items, updated) as ObjectSchema,
            updated,
          ),
        };
      }) as typeof initialValues as SchemaValueType<T>;
    }

    return (
      (initialValue || getDefaultValue(schema)) as SchemaValueType<
        ArraySchema<typeof schema.items>
      >
    ).map((value) => populateValues(schema.items, value)) as SchemaValueType<T>;
  }

  if (Object.prototype.hasOwnProperty.call(schema, 'const')) {
    return schema.const as SchemaValueType<T>;
  }

  // Both `null` and `undefined` should yield the default value
  return initialValue == null ? getDefaultValue(schema) : initialValue;
}

function getDefaultValue<T extends Schema>(schema: T): SchemaValueType<T> {
  if (Object.prototype.hasOwnProperty.call(schema, 'default')) {
    return schema.default as SchemaValueType<T>;
  }

  if (isObjectSchema(schema)) {
    return {} as SchemaValueType<T>;
  }

  if (isStringSchema(schema)) {
    return '' as SchemaValueType<T>;
  }

  if (isBooleanSchema(schema)) {
    return null as SchemaValueType<T>;
  }

  if (isNumberSchema(schema)) {
    return null as SchemaValueType<T>;
  }

  if (isIntegerSchema(schema)) {
    return null as SchemaValueType<T>;
  }

  if (isNullSchema(schema)) {
    return null as SchemaValueType<T>;
  }

  if (isArraySchema(schema)) {
    return [] as unknown as SchemaValueType<T>;
  }

  throw new Error(`getDefaultValue invalid schema ${JSON.stringify(schema)}`);
}

/**
 * Keep only properties that are defined in `schema`.
 */
export function removeRedundantValues<T extends Schema>(
  schema: Schema,
  value: unknown,
): SchemaValueType<T> {
  if (isObjectSchema(schema)) {
    const properties = schema.properties || {};
    if (typeof value !== 'object' || value == null) {
      return {} as SchemaValueType<T>;
    }
    return Object.keys(properties).reduce(
      (result, property) => {
        result[property] = removeRedundantValues(
          properties[property],
          value[property as keyof typeof value],
        );
        return result;
      },
      {} as Record<string, unknown>,
    ) as SchemaValueType<T>;
  }

  if (isArraySchema(schema)) {
    if (!Array.isArray(value)) {
      return [] as unknown as SchemaValueType<T>;
    }
    return value.map((item) =>
      removeRedundantValues(resolveSchema(schema.items, item), item),
    ) as SchemaValueType<T>;
  }

  if (
    isStringSchema(schema) &&
    schema.format &&
    FORMAT_SANITIZERS[schema.format]
  ) {
    return FORMAT_SANITIZERS[schema.format]!(
      String(value),
    ) as SchemaValueType<T>;
  }

  return value as SchemaValueType<T>;
}
