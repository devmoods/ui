import { FORMAT_VALIDATORS } from './formats';

import { hasErrors } from '../errors';
import {
  type ArraySchema,
  type BooleanSchema,
  type Errors,
  type IntegerSchema,
  type MessageWithArgs,
  type NullSchema,
  type NumberSchema,
  type ObjectSchema,
  type Schema,
  type SchemaValueType,
  type StringSchema,
  assertIsObjectSchema,
  isArraySchema,
  isBooleanSchema,
  isIntegerSchema,
  isNullSchema,
  isNumberSchema,
  isObjectSchema,
  isStringSchema,
} from '../types';
import { warning } from '../utils';

export type SchemaValidator = ReturnType<typeof createSchemaValidator>;

interface SchemaValidatorOptions {
  formats?: Record<string, (value: unknown) => boolean>;
}

const defaultFormats = FORMAT_VALIDATORS;

export function createSchemaValidator({
  formats = defaultFormats,
}: SchemaValidatorOptions = {}) {
  function validateString(
    schema: StringSchema,
    value: string | null | undefined,
    required: boolean,
  ): Errors<StringSchema> {
    if (typeof schema.const !== 'undefined' && schema.const !== value) {
      return [message('errors.const', schema, { value: schema.const })];
    }

    const errors = [];
    if (isBlank(value)) {
      if (!required) {
        return [];
      }

      errors.push(getMessageKey('errors.required', schema));
      return errors;
    }

    const length = (value as string).length;

    if (schema.minLength != null && length < schema.minLength) {
      errors.push(
        message('errors.minLength', schema, {
          minLength: schema.minLength,
        }),
      );
    }

    if (schema.maxLength != null && length > schema.maxLength) {
      errors.push(
        message('errors.maxLength', schema, {
          maxLength: schema.maxLength,
        }),
      );
    }

    if (schema.enum && !schema.enum.includes(value!)) {
      errors.push(
        message('errors.oneOf', schema, {
          values: schema.enum,
        }),
      );
    }

    if (
      schema.oneOf &&
      !schema.oneOf.some((s) => !hasErrors(validate(s, value!, true)))
    ) {
      errors.push(message('errors.oneOf', schema, {}));
    }

    if (schema.format) {
      const format = schema.format;

      warning(
        Object.prototype.hasOwnProperty.call(formats, format),
        `${format} format validator is not implemented.`,
      );

      const formatValidationFunction = formats[format];

      if (
        formatValidationFunction != null &&
        !formatValidationFunction(value!)
      ) {
        errors.push(
          getMessageKey(`errors.invalidFormat.${schema.format}`, schema),
        );
      }
    }

    return errors;
  }

  function validateBoolean(
    schema: BooleanSchema,
    value: boolean | null | undefined,
    required: boolean,
  ): Errors<BooleanSchema> {
    if (typeof schema.const !== 'undefined' && schema.const !== value) {
      return [
        message('errors.const', schema, {
          value: schema.const,
        }),
      ];
    }

    const errors = [];

    if (isBlank(value)) {
      if (!required) {
        return [];
      }

      errors.push(getMessageKey('errors.required', schema));
      return errors;
    }

    if (schema.enum && !schema.enum.includes(value!)) {
      errors.push(
        message('errors.oneOf', schema, {
          values: schema.enum,
        }),
      );
    }

    return errors;
  }

  function validateNumber(
    schema: NumberSchema,
    value: string | number | null | undefined,
    required: boolean,
  ): Errors<NumberSchema> {
    if (typeof schema.const !== 'undefined' && schema.const !== value) {
      return [
        message('errors.const', schema, {
          value: schema.const,
        }),
      ];
    }

    const errors = [];

    if (isBlank(value) || isNaN(Number(value))) {
      if (!required) {
        return [];
      }

      errors.push(getMessageKey('errors.required', schema));
      return errors;
    }

    const numericValue = parseFloat(`${value}`);

    if (schema.minimum != null && numericValue < schema.minimum) {
      errors.push(
        message('errors.minimum', schema, {
          minimum: schema.minimum,
        }),
      );
    }

    if (schema.maximum != null && numericValue > schema.maximum) {
      errors.push(
        message('errors.maximum', schema, {
          maximum: schema.maximum,
        }),
      );
    }

    return errors;
  }

  function validateInteger(
    schema: IntegerSchema,
    value: string | number | null | undefined,
    required: boolean,
  ): Errors<IntegerSchema> {
    if (typeof schema.const !== 'undefined' && schema.const !== value) {
      return [message('errors.const', schema, { value: schema.const })];
    }

    const errors = [];

    if (isBlank(value) || isNaN(Number(value))) {
      if (!required) {
        return [];
      }

      errors.push(getMessageKey('errors.required', schema));
      return errors;
    }

    const numericValue = parseFloat(`${value}`);

    if (!Number.isInteger(numericValue)) {
      errors.push(getMessageKey('errors.notAnInteger', schema));
    }

    if (schema.minimum != null && numericValue < schema.minimum) {
      errors.push(
        message('errors.minimum', schema, {
          minimum: schema.minimum,
        }),
      );
    }

    if (schema.maximum != null && numericValue > schema.maximum) {
      errors.push(
        message('errors.maximum', schema, {
          maximum: schema.maximum,
        }),
      );
    }

    return errors;
  }

  function validateArray(
    schema: ArraySchema,
    value: any[] | null | undefined,
  ): Errors<ArraySchema> {
    const errors: Errors<ArraySchema> = {
      all: [],
      items: [],
    };

    if (schema.minItems != null && (value || []).length < schema.minItems) {
      errors.all.push(
        message('errors.minItems', schema, {
          count: schema.minItems,
        }),
      );
    }

    if (schema.maxItems != null && (value || []).length > schema.maxItems) {
      errors.all.push(
        message('errors.maxItems', schema, {
          count: schema.maxItems,
        }),
      );
    }

    if (schema.contains) {
      const contains = schema.contains as Schema;
      if (
        !Array.isArray(value) ||
        value.every((item) => hasErrors(validate(contains, item, false)))
      ) {
        errors.all.push(getMessageKey('errors.notContains', schema));
      }
    }

    if (value && value.length > 0) {
      errors.items = value.map((item) => {
        const itemSchema = resolveSchema(schema.items, item);
        const result = validate(itemSchema, item, false);

        if (isObjectSchema(itemSchema)) {
          return {
            _id: item._id,
            ...result,
          };
        }

        return result;
      });
    }

    return errors;
  }

  function validateObject(
    schema: ObjectSchema,
    value: { [key: string]: unknown },
  ): Errors<ObjectSchema> {
    const properties = schema.properties || {};
    const errors = Object.keys(properties).reduce<Errors<ObjectSchema>>(
      (acc, propertyName) => {
        acc[propertyName] = validate(
          properties[propertyName],
          (value || {})[propertyName],
          (schema.required || []).includes(propertyName),
        );
        return acc;
      },
      { _all: [] },
    );

    if (schema.anyOf) {
      let valid = false;
      for (const subschema of schema.anyOf) {
        if (!hasErrors(validateObject(subschema, value))) {
          valid = true;
          break;
        }
      }

      if (!valid) {
        errors._all = [getMessageKey('errors.anyOf', schema)];
      }
    }

    return errors;
  }

  function validateNull(
    schema: NullSchema,
    value: unknown,
  ): Errors<NullSchema> {
    if (value == null) {
      return [];
    }

    return [getMessageKey('errors.shouldBeNull', schema)];
  }

  const validationCache = new WeakMap<
    Schema,
    { value: unknown; required: boolean; errors: Errors<Schema> }
  >();

  function validate(
    schema: Schema,
    value: any,
    required: boolean,
  ): Errors<Schema> {
    const memoize = (fn: () => any) => {
      const cached = validationCache.get(schema);
      // Requiredness comes from the parent and can change independently of schema.
      if (cached && cached.value === value && cached.required === required) {
        return cached.errors;
      }

      const errors = fn();

      if (cached) {
        cached.value = value;
        cached.required = required;
        cached.errors = errors;
      } else {
        validationCache.set(schema, { value, required, errors });
      }

      return errors;
    };

    if (isObjectSchema(schema)) {
      return validateObject(schema, value);
    }

    if (isStringSchema(schema)) {
      return memoize(() => validateString(schema, value, required));
    }

    if (isBooleanSchema(schema)) {
      return memoize(() => validateBoolean(schema, value, required));
    }

    if (isNumberSchema(schema)) {
      return memoize(() => validateNumber(schema, value, required));
    }

    if (isIntegerSchema(schema)) {
      return memoize(() => validateInteger(schema, value, required));
    }

    if (isArraySchema(schema)) {
      return validateArray(schema, value);
    }

    if (isNullSchema(schema)) {
      return validateNull(schema, value);
    }

    throw new Error(
      `validateSchema() got invalid schema ${JSON.stringify(schema)}`,
    );
  }

  function validateSchema(schema: Schema, value: unknown): Errors<Schema> {
    return validate(schema, value, true);
  }

  return {
    validateSchema,
  };
}

function message<Args>(
  key: string,
  schema: Schema,
  args: Args,
): MessageWithArgs<Args> {
  return {
    message: getMessageKey(key, schema),
    args,
  };
}

function getMessageKey(defaultKey: string, schema: Schema) {
  return schema.$bitiforms?.errorMessages?.[defaultKey] || defaultKey;
}

function isBlank(value: unknown) {
  if (typeof value === 'string') {
    return value.trim() === '';
  }
  return value == null;
}

let validateSchema: ReturnType<typeof createSchemaValidator>['validateSchema'];
function getValidateSchema() {
  if (validateSchema == null) {
    validateSchema = createSchemaValidator().validateSchema;
  }
  return validateSchema;
}

function evaluateIf(schema: ObjectSchema, values: { [key: string]: any }) {
  if (!isObjectSchema(schema)) {
    throw new Error('Tried to evaluate an if that is not a ObjectSchema');
  }

  const errors = getValidateSchema()(schema, values);
  return !hasErrors(errors);
}

export function resolveSchema(schema: Schema, values: any): Schema {
  const $bitiforms = schema['$bitiforms'] || {};

  if (isObjectSchema(schema)) {
    const properties = { ...(schema['properties'] || {}) };
    const required = [...(schema['required'] || [])];

    for (const property of Object.keys(properties)) {
      properties[property] = resolveSchema(
        properties[property],
        (values || {})[property],
      );
    }

    if (schema['if']) {
      if (schema['then'] != null) {
        assertIsObjectSchema(
          schema['then'],
          `schemas using \`if\` should also have \`then\` of type object: ${JSON.stringify(
            schema,
          )}`,
        );
      }

      const branch = evaluateIf(schema['if'], values)
        ? schema['then']
        : schema['else'];

      warning(
        typeof branch?.['$bitiforms'] === 'undefined',
        `$bitiforms must not be set on branched schemas.
        Got schema ${JSON.stringify(branch, null, 2)}`,
      );

      const resolvedBranch =
        branch != null ? resolveSchema(branch, values) : null;

      if (resolvedBranch) {
        assertIsObjectSchema(
          resolvedBranch,
          `then and else schemas must be object schemas: ${JSON.stringify(
            resolvedBranch,
            null,
            2,
          )}`,
        );

        if (resolvedBranch['required']) {
          required.push(...resolvedBranch['required']);
        }

        Object.assign(properties, resolvedBranch['properties']);
      }
    }

    if (schema['allOf']) {
      for (const subschema of schema['allOf']) {
        const resolved = resolveSchema(subschema, values);
        if (isObjectSchema(resolved)) {
          if (resolved['required']) {
            required.push(...resolved['required']);
          }

          Object.assign(properties, resolved['properties']);
        }
      }
    }

    const resolvedSchema: ObjectSchema = {
      ['type']: 'object',
      ['properties']: properties,
      ['$bitiforms']: $bitiforms,
      ['required']: [...new Set(required)],
    };

    if (schema.title) {
      resolvedSchema['title'] = schema.title;
    }

    if (schema.description) {
      resolvedSchema['description'] = schema.description;
    }

    return resolvedSchema;
  }

  return schema;
}

function resolveArrayOfObjectSchemas(
  schemas: ObjectSchema[],
  values: { [key: string]: any } | null | undefined = {},
): ObjectSchema[] {
  const resolvedSchemas = [];

  for (const schema of schemas) {
    const resolvedSchema = resolveSchema(schema, values);

    if (isNonEmptyObjectSchema(resolvedSchema)) {
      resolvedSchemas.push(resolvedSchema);
    }
  }

  return resolvedSchemas;
}

/**
 * Check if a schema describes an object with valid properties.
 */
function isNonEmptyObjectSchema(schema: Schema): schema is ObjectSchema {
  return !!(
    isObjectSchema(schema) &&
    schema['properties'] &&
    Object.keys(schema['properties']).length > 0
  );
}

/**
 * Returns a new schema without `if`, `else` and `then`s
 * after evaluating the original schema against `values`.
 */
export function resolveBaseSchema<T extends ObjectSchema>(
  baseSchema: T[] | T,
  values: Partial<SchemaValueType<T>> | null | undefined,
): ObjectSchema[] {
  if (Array.isArray(baseSchema)) {
    return resolveArrayOfObjectSchemas(baseSchema, values);
  }

  const hasProperties = Object.keys(baseSchema['properties'] || {}).length > 0;

  if (Array.isArray(baseSchema['allOf'])) {
    const { allOf, ...rest } = baseSchema;
    return resolveArrayOfObjectSchemas(
      // @ts-expect-error hard to fix
      hasProperties ? [rest].concat(allOf) : allOf,
      values,
    );
  }

  if (hasProperties) {
    return resolveArrayOfObjectSchemas([baseSchema], values);
  }

  throw new Error(
    'resolveBaseSchema() either takes an array of ObjectSchemas or an ObjectSchema with an .allOf property.',
  );
}

export function mergeObjectSchemas(schemas: ObjectSchema[]): ObjectSchema {
  const result: ObjectSchema = {
    ['type']: 'object',
    ['properties']: {},
  };

  const required = [];
  for (const schema of schemas) {
    Object.assign(result['properties']!, schema['properties']);

    if (schema['required']) {
      required.push(...schema['required']);
    }
  }

  if (required.length > 0) {
    result['required'] = [...new Set(required)];
  }

  return result;
}
