import { updateObjectValueAtPath } from '../jsonschema/pointer';
import { type ObjectSchema, type Schema } from '../types';

export interface Fixture {
  name: string;
  schema: ObjectSchema;
  values: Record<string, any>;
  edit: (values: Record<string, any>, iteration: number) => Record<string, any>;
}

function fields(count: number): Record<string, Schema> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => [
      `field${i}`,
      { type: 'string', minLength: 3, maxLength: 80 },
    ]),
  );
}

function values(count: number, prefix: string) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => [`field${i}`, `${prefix}-${i}`]),
  );
}

function wide(count: number): Fixture {
  const properties = fields(count);
  return {
    name: `wide-${count}`,
    schema: { type: 'object', properties, required: Object.keys(properties) },
    values: values(count, 'value'),
    edit: (current, i) =>
      updateObjectValueAtPath(
        current,
        `/field${Math.floor(count / 2)}`,
        i % 2 ? `edit-${i}` : '',
      ),
  };
}

function rows(count: number): Fixture {
  const properties = fields(8);
  return {
    name: `rows-${count}x8`,
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          minItems: 1,
          maxItems: count + 1,
          items: {
            type: 'object',
            properties,
            required: Object.keys(properties),
          },
        },
      },
    },
    values: {
      rows: Array.from({ length: count }, (_, i) => ({
        _id: i + 1,
        ...values(8, `row-${i}`),
      })),
    },
    edit: (current, i) =>
      updateObjectValueAtPath(
        current,
        `/rows/${Math.floor(count / 2)}/field0`,
        i % 2 ? `edit-${i}` : '',
      ),
  };
}

function conditional(count: number): Fixture {
  return {
    name: `conditional-${count}`,
    schema: {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: count }, (_, i) => [
          `section${i}`,
          {
            type: 'object',
            properties: {
              enabled: { type: 'boolean' },
              detail: { type: 'string', minLength: 3 },
            },
            if: {
              type: 'object',
              properties: { enabled: { type: 'boolean', const: true } },
            },
            then: { type: 'object', required: ['detail'] },
          },
        ]),
      ),
    },
    values: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [
        `section${i}`,
        { enabled: false, detail: '' },
      ]),
    ),
    edit: (current) =>
      updateObjectValueAtPath<boolean, Record<string, any>>(
        current,
        `/section${Math.floor(count / 2)}/enabled`,
        (enabled) => !enabled,
      ),
  };
}

// Factories keep each measured workload's values and validator cache independent.
export const fixtureFactories = [
  () => wide(100),
  () => wide(1000),
  () => rows(100),
  () => rows(1000),
  () => conditional(100),
];
