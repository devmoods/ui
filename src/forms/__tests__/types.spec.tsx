import {
  defineSchema,
  isObjectSchema,
  isStringSchema,
  type ArraySchema,
  type BooleanSchema,
  type InferSchemaType,
  type NumberSchema,
  type ObjectSchema,
  type SchemaValueType,
  type StringSchema,
} from '../types';

test('isObjectSchema', () => {
  expect(isObjectSchema({ if: { properties: { a: { const: 'b' } } } })).toEqual(
    true,
  );
});

test('defineSchema: string', () => {
  const schema = defineSchema({
    type: 'string',
  });
  assertType<StringSchema>(schema);
});

test('defineSchema: array', () => {
  const schema = defineSchema({
    type: 'array',
    items: { type: 'number' },
  });
  assertType<ArraySchema<NumberSchema>>(schema);
});

test('defineSchema: object', () => {
  const schema1 = defineSchema({
    type: 'object',
    properties: {
      foo: { type: 'string' },
    },
  });
  assertType<ObjectSchema<{ foo: StringSchema }>>(schema1);

  const schema2 = defineSchema({
    type: 'object',
    properties: {
      foo: { type: 'number' },
    },
  });
  assertType<ObjectSchema<{ foo: NumberSchema }>>(schema2);

  const schema3 = defineSchema({
    properties: {
      foo: { type: 'string' },
    },
  });
  assertType<ObjectSchema<{ foo: StringSchema }>>(schema3);

  const schema4 = defineSchema({
    // @ts-expect-error typo
    typo: 'object', // Type error!
    properties: {
      foo: { type: 'string' },
    },
  });

  assertType<ObjectSchema<{ foo: StringSchema }>>(schema4);

  const schema5 = defineSchema({
    type: 'boolean',
    title: 'My Boolean',
    description: 'A string field',
    $bitiforms: {
      widget: 'textarea',
    },
  });

  assertType<BooleanSchema>(schema5);
});

test('defineSchema: if/then/else', () => {
  const schema = defineSchema({
    properties: {
      topic: { type: 'string' },
    },
    allOf: [
      {
        if: {
          properties: {
            topic: { const: 'A' },
          },
        },
        then: {
          properties: {
            salary: { type: 'number', title: 'What do you want?' },
          },
        },
      },
    ],
  });

  assertType<ObjectSchema<{ topic: StringSchema; salary: NumberSchema }>>(
    schema,
  );

  type Value = SchemaValueType<typeof schema>;

  expectTypeOf<Value['topic']>().toEqualTypeOf<string | null>();
  expectTypeOf<Value['salary']>().toMatchTypeOf<number | null>();

  assertType<Value>({
    topic: 'A',
    salary: 100000,
  });
});

test('InferSchemaType', () => {
  type Schema = InferSchemaType<{
    properties: {
      age: NumberSchema;
      skills: ArraySchema<StringSchema>;
    };
    allOf: [
      {
        properties: {
          name: StringSchema;
          attrs: ObjectSchema<{ cool: BooleanSchema }>;
        };
        if: {
          properties: {
            age: { const: 1 };
          };
        };
        then: {
          properties: {
            isBaby: { type: 'boolean' };
          };
        };
      },
    ];
    then: {
      properties: {
        foo: { type: 'boolean' };
      };
    };
    else: {
      properties: {
        baz: { type: 'number' };
      };
    };
  }>;

  type Values = SchemaValueType<Schema>;

  assertType<Values>({
    age: 1,
    isBaby: true,
    skills: ['a', 'b'],
    name: 'John',
    attrs: { cool: true },
    foo: null,
    baz: 1,
  });
});

test('isStringSchema()', () => {
  expect(isStringSchema({ type: 'string' })).toEqual(true);
  expect(isStringSchema({ const: 'foo' })).toEqual(true);
  expect(isStringSchema({ anyOf: [{ const: 'foo' }] })).toEqual(true);
});
