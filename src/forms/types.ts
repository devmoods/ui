import { type EventHandler, type SyntheticEvent } from 'react';

import { type Texts } from './context';
import {
  type JsonPointerOrString,
  type ValidationStringFormat,
} from './jsonschema';

/**
 * Use this function to define schemas in a type safe way.
 *
 * ```ts
 * defineSchema({ typo: 'string' });
 * ```
 *
 * It will detect invalid values like `typo` instead of `type`
 * in the example and other excess properties.
 */
export function defineSchema<T extends Schema>(
  schema: ExactSchemaType<T>,
): InferSchemaType<T> {
  return schema as unknown as InferSchemaType<T>;
}

export type FormBaseSchema = ObjectSchema;

export type SubmissionState =
  | 'not-submitted'
  | 'submitting'
  | 'submitted'
  | 'failed';

export type SubmitHandler<T extends FormBaseSchema> = (state: {
  values: SchemaValueType<T>;
  errors: Errors<T>;
  isValid: boolean;
}) => Promise<boolean> | Promise<void> | undefined | boolean;

export interface MessageWithArgs<Args = { [key: string]: any }> {
  message: string;
  args: Args;
}

export type ErrorMessage = string | MessageWithArgs;

export interface FormRendererProps<T extends FormBaseSchema> {
  name: string;
  schema: T;
  errors: Errors<T>;
  values: SchemaValueType<T>;
  submissionState: SubmissionState;
  clearSubmission: () => void;
  submissionErrors: { [key: string]: ErrorMessage };
  steps: FormStep<T>[];
  onSubmit: EventHandler<SyntheticEvent<HTMLFormElement>>;
  revealAllErrors: (value: boolean) => void;
}

export interface FormStep<T extends FormBaseSchema> {
  fields: { [key in keyof SchemaValueType<T>]: FieldProps<T> };
  isValid: () => boolean;
}

export interface FieldProps<T extends Schema, Value = SchemaValueType<T>> {
  schema: T;
  id: string;
  name: string;
  path: JsonPointerOrString;
  value: Value;
  onChange: (e: FieldChangeEvent<Value>) => void;
  errors: Errors<T>;
  texts?: Texts;
  disabled?: boolean;
}

export interface FieldChangeEvent<Value = any> {
  target: {
    name: string;
    value: Value;
  };
}

// JSON Schema types

export type ValidSchemaKeys =
  | keyof Schema
  | keyof ObjectSchema
  | keyof ArraySchema;

export type ExactSchemaType<T> = {
  [K in keyof T]: K extends ValidSchemaKeys ? T[K] : never;
} & (T extends { type: 'string' }
  ? StringSchema
  : T extends { type: 'number' }
    ? NumberSchema
    : T extends { type: 'integer' }
      ? IntegerSchema
      : T extends { type: 'boolean' }
        ? BooleanSchema
        : T extends { type: 'null' }
          ? NullSchema
          : T extends { type: 'array' }
            ? ArraySchema
            : T extends { type: 'object' } | { properties: any }
              ? ObjectSchema
              : Schema);

type MergeSchemaProperties<T> =
  T extends Array<ObjectSchema<infer P>>
    ? P &
        (T extends Array<{
          if: any;
          then?: infer Then extends ObjectSchema;
          else?: infer Else extends ObjectSchema;
          properties?: infer BaseProps;
        }>
          ? BaseProps &
              (Then extends ObjectSchema<infer ThenProps> ? ThenProps : {}) &
              (Else extends ObjectSchema<infer ElseProps> ? ElseProps : {})
          : {})
    : never;

type InferObjectSchemaType<T> = T extends {
  properties: infer P extends { [key: string]: Schema };
  allOf?: infer A;
  anyOf?: infer B;
  oneOf?: infer C;
  then?: infer D extends ObjectSchema;
  else?: infer E extends ObjectSchema;
}
  ? ObjectSchema<
      P &
        (A extends Array<ObjectSchema> ? MergeSchemaProperties<A> : {}) &
        (B extends Array<ObjectSchema> ? MergeSchemaProperties<B> : {}) &
        (C extends Array<ObjectSchema> ? MergeSchemaProperties<C> : {}) &
        (D extends ObjectSchema ? D['properties'] : {}) &
        (E extends ObjectSchema ? E['properties'] : {})
    >
  : never;

export type InferSchemaType<T> = T extends { type: 'string' }
  ? StringSchema
  : T extends { type: 'number' }
    ? NumberSchema
    : T extends { type: 'integer' }
      ? IntegerSchema
      : T extends { type: 'boolean' }
        ? BooleanSchema
        : T extends { type: 'null' }
          ? NullSchema
          : T extends { type: 'array'; items: infer Items extends Schema }
            ? ArraySchema<Items>
            : T extends { type: 'object' }
              ? InferObjectSchemaType<T>
              : T extends { properties: any }
                ? InferObjectSchemaType<T>
                : T extends { allOf: any }
                  ? ObjectSchema
                  : T extends { if: any }
                    ? ObjectSchema
                    : T extends { required: any }
                      ? ObjectSchema
                      : T extends { const: string }
                        ? StringSchema
                        : T extends { const: number }
                          ? NumberSchema
                          : T extends { const: boolean }
                            ? BooleanSchema
                            : T extends { const: null }
                              ? NullSchema
                              : Schema;

export interface BitiformsExtras {
  propertyOrder?: string[];
  widget?: string;
  widgetProps?: Record<string, unknown>;
  placeholder?: string;
  autoComplete?: boolean | string;
  autoFocus?: boolean;
  errorMessages?: { [key: string]: string };
}

export interface SchemaExtensions {
  $bitiforms?: BitiformsExtras;
}

export interface StringSchema extends SchemaExtensions {
  type?: 'string';
  title?: string;
  const?: string;
  description?: string;
  enum?: (string | null)[];
  $enumNames?: string[];
  format?: ValidationStringFormat;
  oneOf?: StringSchema[];
  anyOf?: StringSchema[];
  minLength?: number;
  maxLength?: number;
  default?: string | null;
}

export interface NumberSchema extends SchemaExtensions {
  type?: 'number';
  title?: string;
  description?: string;
  minimum?: number;
  maximum?: number;
  default?: number | null;
  const?: number | null;
}

export interface IntegerSchema extends SchemaExtensions {
  type?: 'integer';
  title?: string;
  description?: string;
  minimum?: number;
  maximum?: number;
  default?: number | null;
  const?: number | null;
}

export interface ObjectSchema<
  Properties extends { [key: string]: Schema } = { [key: string]: Schema },
> extends SchemaExtensions {
  type?: 'object';
  title?: string;
  description?: string;
  properties?: Properties;
  allOf?: ObjectSchema[];
  anyOf?: ObjectSchema[];
  oneOf?: ObjectSchema[];
  if?: ObjectSchema;
  then?: ObjectSchema;
  else?: ObjectSchema | null;
  required?: string[];
  default?: any;
}

export interface ArraySchema<
  Items extends Schema = Schema,
> extends SchemaExtensions {
  type?: 'array';
  title?: string;
  description?: string;
  items: Items;
  additionalItems?: boolean;
  minItems?: number;
  maxItems?: number;
  contains?: Schema;
  default?: any[];
}

export interface BooleanSchema extends SchemaExtensions {
  type?: 'boolean';
  title?: string;
  description?: string;
  enum?: (boolean | null)[];
  $enumNames?: string[];
  default?: boolean | null;
  const?: boolean | null;
}

export interface NullSchema extends SchemaExtensions {
  type?: 'null';
  title?: string;
  description?: string;
  default?: null;
  const?: null;
}

// To create a circularly referenced Schema type
interface ObjectSchemaI extends ObjectSchema<{ [key: string]: Schema }> {}
interface ArraySchemaI extends ArraySchema<Schema> {}

export type Schema =
  | StringSchema
  | NumberSchema
  | IntegerSchema
  | ObjectSchemaI
  | ArraySchemaI
  | BooleanSchema
  | NullSchema;

export type PrimitiveSchema =
  | StringSchema
  | NumberSchema
  | IntegerSchema
  | BooleanSchema
  | NullSchema;

export type SchemaType = Schema['type'];

export type SchemaValueType<SchemaT extends Schema> =
  SchemaT extends StringSchema
    ? string | null
    : SchemaT extends NumberSchema
      ? number | null
      : SchemaT extends IntegerSchema
        ? number | null
        : SchemaT extends BooleanSchema
          ? boolean | null
          : SchemaT extends ArraySchema<infer U>
            ? ArraySchemaValue<U>
            : SchemaT extends ObjectSchema<infer U>
              ? ObjectSchemaValue<U>
              : never;

export interface ArraySchemaValue<T extends Schema> extends Array<
  T extends ObjectSchema<infer K>
    ? ObjectSchemaValue<K & { _id?: NumberSchema }>
    : SchemaValueType<T>
> {}

export type ObjectSchemaValue<T extends { [key: string]: Schema }> = {
  [K in keyof T]: SchemaValueType<T[K]>;
};

export interface ArraySchemaErrors<T extends Schema> extends Array<Errors<T>> {}

export type ObjectSchemaErrors<T extends { [key: string]: Schema }> = {
  [K in keyof T]: Errors<T[K]>;
} & { _all: ErrorMessage[] };

export type Errors<SchemaT> = SchemaT extends PrimitiveSchema
  ? ErrorMessage[]
  : SchemaT extends ArraySchema<infer U>
    ? { all: ErrorMessage[]; items: ArraySchemaErrors<U> }
    : SchemaT extends ObjectSchema<infer U>
      ? ObjectSchemaErrors<U>
      : never;

export function isObjectSchema(schema: Schema): schema is ObjectSchema {
  return (
    schema.type === 'object' ||
    !!(schema as any).properties ||
    Array.isArray((schema as any).required) ||
    Array.isArray((schema as any).allOf) ||
    !!((schema as any).if && isObjectSchema((schema as any).if))
  );
}

export function assertIsObjectSchema(
  schema?: Schema,
  message: string = 'schema must be of type object',
): asserts schema is ObjectSchema {
  if (!schema || !isObjectSchema(schema)) {
    throw new Error(message);
  }
}

export function isStringSchema(schema: Schema): schema is StringSchema {
  return !!(
    schema.type === 'string' ||
    typeof (schema as StringSchema).const === 'string' ||
    ('anyOf' in schema &&
      schema.anyOf &&
      schema.anyOf.every(
        (s) => isStringSchema(s) && typeof s.const === 'string',
      ))
  );
}

export function isNumberSchema(schema: Schema): schema is NumberSchema {
  return schema.type === 'number';
}

export function isIntegerSchema(schema: Schema): schema is IntegerSchema {
  return schema.type === 'integer';
}

export function isBooleanSchema(schema: Schema): schema is BooleanSchema {
  return (
    schema.type === 'boolean' ||
    typeof (schema as BooleanSchema).const === 'boolean'
  );
}

export function isArraySchema(schema: Schema): schema is ArraySchema {
  return schema.type === 'array';
}

export function isNullSchema(schema: Schema): schema is NullSchema {
  return schema.type === 'null';
}
