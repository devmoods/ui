import Ajv from 'ajv';

import { hasErrors } from '../../errors';
import { type Errors, type ObjectSchema, type Schema } from '../../types';
import { createSchemaValidator } from '../validator';

const { validateSchema } = createSchemaValidator();

test.each([
  ['number', 'minimum'],
  ['number', 'maximum'],
  ['integer', 'minimum'],
  ['integer', 'maximum'],
] as const)('validateSchema: %s respects %s zero', (type, limit) => {
  const schema: Schema = { type, [limit]: 0 };
  const invalidValue = limit === 'minimum' ? -1 : 1;

  expectSchemaValidationsToMatch(schema, invalidValue, [
    { message: `errors.${limit}`, args: { [limit]: 0 } },
  ]);
  expectSchemaValidationsToMatch(schema, 0, []);
  expectSchemaValidationsToMatch(schema, -invalidValue, []);
});

test('validateSchema: maxLength zero permits an empty optional string only', () => {
  const schema: ObjectSchema = {
    type: 'object',
    properties: { text: { type: 'string', minLength: 0, maxLength: 0 } },
  };
  expectSchemaValidationsToMatch(
    schema,
    { text: 'x' },
    {
      _all: [],
      text: [{ message: 'errors.maxLength', args: { maxLength: 0 } }],
    },
  );
  expectSchemaValidationsToMatch(schema, { text: '' }, { _all: [], text: [] });
});

test('validateSchema: maxItems zero permits an empty array only', () => {
  const schema: Schema = {
    type: 'array',
    items: { type: 'string' },
    minItems: 0,
    maxItems: 0,
  };
  expectSchemaValidationsToMatch(schema, ['x'], {
    all: [{ message: 'errors.maxItems', args: { count: 0 } }],
    items: [[]],
  });
  expectSchemaValidationsToMatch(schema, [], { all: [], items: [] });
});

test.each(['string', 'boolean', 'number', 'integer'] as const)(
  'validateSchema: %s cache respects changes to requiredness',
  (type) => {
    const validator = createSchemaValidator();
    const field = { type };
    const optional: ObjectSchema = { properties: { field } };
    const required: ObjectSchema = { ...optional, required: ['field'] };
    const values = { field: type === 'string' ? '' : null };

    expect(validator.validateSchema(optional, values)).toEqual({
      _all: [],
      field: [],
    });
    expect(validator.validateSchema(required, values)).toEqual({
      _all: [],
      field: ['errors.required'],
    });
    expect(validator.validateSchema(optional, values)).toEqual({
      _all: [],
      field: [],
    });
  },
);

test('validateSchema: unchanged fields reuse cached validation results', () => {
  const format = vi.fn(() => false);
  const validator = createSchemaValidator({ formats: { custom: format } });
  const schema: Schema = { type: 'string', format: 'custom' };

  const errors = validator.validateSchema(schema, 'first');
  expect(errors).toEqual(['errors.invalidFormat.custom']);
  expect(validator.validateSchema(schema, 'first')).toBe(errors);
  expect(format).toHaveBeenCalledTimes(1);

  validator.validateSchema(schema, 'second');
  expect(format).toHaveBeenCalledTimes(2);
});

function expectSchemaValidationsToMatch(
  schema: Schema,
  values: unknown,
  expectedErrors: unknown,
) {
  const ajv = new Ajv();

  expect(validateSchema(schema, values)).toEqual(expectedErrors);
  expect(!hasErrors(validateSchema(schema, values))).toEqual(
    ajv.validate(schema, values),
  );
}

test('hasErrors', () => {
  expect(hasErrors([])).toEqual(false);
  expect(hasErrors(['required'])).toEqual(true);

  expect(hasErrors({ field: ['required'] })).toEqual(true);
  expect(hasErrors({ field: [] })).toEqual(false);

  expect(hasErrors(null)).toEqual(false);
  expect(hasErrors(undefined)).toEqual(false);
  expect(hasErrors(false)).toEqual(false);
  expect(hasErrors(true)).toEqual(false);

  expect(hasErrors({ all: [], items: null })).toEqual(false);
  expect(hasErrors({ all: ['minItems'], items: null })).toEqual(true);
  expect(hasErrors({ all: [], items: [{ field: ['present'] }] })).toEqual(true);
  expect(hasErrors({ all: [], items: [{ field: [] }] })).toEqual(false);

  expect(hasErrors({ all: [], items: [[]] })).toEqual(false);
  expect(hasErrors({ all: [], items: [['minItems']] })).toEqual(true);
});

test('validateSchema: object', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      name: {
        type: 'string',
      },
    },
    required: ['name'],
  };

  expectSchemaValidationsToMatch(
    schema,
    {},
    {
      name: ['errors.required'],
      _all: [],
    },
  );

  expectSchemaValidationsToMatch(
    schema,
    { name: 'Ola' },
    { name: [], _all: [] },
  );
});

test('validateSchema: array with object items', () => {
  const schema: Schema = {
    type: 'array',
    items: {
      type: 'object',
      required: ['age'],
      properties: {
        name: {
          type: 'string',
        },
      },
      if: {
        properties: {
          name: {
            type: 'string',
            enum: ['jeff'],
          },
        },
      },
      then: {
        properties: {
          age: {
            type: 'number',
          },
        },
      },
    },
  };

  const values = [{ name: 'jeff' }, { name: 'tim' }];

  expectSchemaValidationsToMatch(schema, values, {
    all: [],
    items: [
      {
        age: ['errors.required'],
        name: [],
        _all: [],
      },
      {
        name: [],
        _all: [],
      },
    ],
  });
});

test('validateSchema: primitive should return no errors when blank and not required', () => {
  expect(
    validateSchema(
      {
        type: 'object',
        properties: {
          email: {
            type: 'string',
            format: 'email',
          },
        },
        required: [],
      },
      {
        email: '  ',
      },
    ),
  ).toEqual({ email: [], _all: [] });
});

test.each([
  [1, 2, undefined, true],
  [0, 1, [], false],
  [1, 1, [], true],
  [1, 2, [], true],
  [1, 2, ['a', 'b'], false],
  [1, 2, ['a', 'b', 'c'], true],
] as [number, number, any, any][])(
  `validateSchema: array minItems(%d) and maxItems(%d) %s`,
  (minItems, maxItems, value, invalid) => {
    const schema: Schema = {
      type: 'array',
      items: { type: 'string' },
      minItems,
      maxItems,
    };

    expect(hasErrors(validateSchema(schema, value))).toEqual(invalid);
  },
);

test('validateSchema: object anyOf', () => {
  const schema: ObjectSchema = {
    type: 'object',
    anyOf: [
      {
        type: 'object',
        properties: {
          name: { type: 'string', enum: ['A'] },
        },
      },
      {
        type: 'object',
        properties: {
          name: { type: 'string', enum: ['B'] },
        },
      },
    ],
  };

  expect(hasErrors(validateSchema(schema, { name: 'A' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'B' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'C' }))).toEqual(true);
  expect(validateSchema(schema, { name: 'C' })).toEqual({
    _all: ['errors.anyOf'],
  });
});

test('validateSchema: object anyOf required', () => {
  const schema: ObjectSchema = {
    type: 'object',
    anyOf: [
      {
        type: 'object',
        properties: {
          foo: { type: 'boolean', enum: [false] },
        },
        required: ['foo'],
      },
      {
        type: 'object',
        properties: {
          bar: { type: 'boolean', enum: [true] },
        },
        required: ['bar'],
      },
    ],
  };

  expect(hasErrors(validateSchema(schema, { foo: false }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { foo: false }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { bar: true }))).toEqual(false);
});

test('validateSchema: string oneOf', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      kind: { type: 'string', oneOf: [{ const: 'a' }] },
    },
  };

  const errorMessage = {
    kind: [
      {
        message: 'errors.oneOf',
        args: {},
      },
    ],
    _all: [],
  };

  expect(validateSchema(schema, { kind: 'b' })).toEqual(errorMessage);
});

test('validateSchema: string const', () => {
  const schema: ObjectSchema = {
    type: 'object',
    properties: {
      name: { type: 'string', const: 'hello' },
    },
  };

  const errorMessage = {
    name: [
      {
        message: 'errors.const',
        args: {
          value: 'hello',
        },
      },
    ],
    _all: [],
  };

  expect(validateSchema(schema, {})).toEqual(errorMessage);
  expect(validateSchema(schema, { name: undefined })).toEqual(errorMessage);
  expect(validateSchema(schema, { name: null })).toEqual(errorMessage);
  expect(validateSchema(schema, { name: '' })).toEqual(errorMessage);
  expect(validateSchema(schema, { name: 'test' })).toEqual(errorMessage);
  expect(validateSchema(schema, { name: 'hello' })).toEqual({
    name: [],
    _all: [],
  });
});

test('validateSchema: number const', () => {
  const schema: ObjectSchema = {
    type: 'object',
    properties: {
      value: { type: 'number', const: 1 },
    },
  };

  const errors = {
    value: [
      {
        message: 'errors.const',
        args: {
          value: 1,
        },
      },
    ],
    _all: [],
  };

  expect(validateSchema(schema, {})).toEqual(errors);
  expect(validateSchema(schema, { value: undefined })).toEqual(errors);
  expect(validateSchema(schema, { value: null })).toEqual(errors);
  expect(validateSchema(schema, { value: 123 })).toEqual(errors);
  expect(validateSchema(schema, { value: 1 })).toEqual({ value: [], _all: [] });
});

test('validateSchema: integer const', () => {
  const schema: ObjectSchema = {
    type: 'object',
    properties: {
      value: { type: 'integer', const: 1 },
    },
  };

  const errors = {
    value: [
      {
        message: 'errors.const',
        args: {
          value: 1,
        },
      },
    ],
    _all: [],
  };

  expect(validateSchema(schema, {})).toEqual(errors);
  expect(validateSchema(schema, { value: undefined })).toEqual(errors);
  expect(validateSchema(schema, { value: null })).toEqual(errors);
  expect(validateSchema(schema, { value: 123 })).toEqual(errors);
  expect(validateSchema(schema, { value: 1 })).toEqual({ value: [], _all: [] });
});

test('validateSchema: boolean const', () => {
  const schema: ObjectSchema = {
    type: 'object',
    properties: {
      value: { type: 'boolean', const: false },
    },
  };

  const errors = {
    value: [
      {
        message: 'errors.const',
        args: {
          value: false,
        },
      },
    ],
    _all: [],
  };

  expect(validateSchema(schema, {})).toEqual(errors);
  expect(validateSchema(schema, { value: undefined })).toEqual(errors);
  expect(validateSchema(schema, { value: null })).toEqual(errors);
  expect(validateSchema(schema, { value: true })).toEqual(errors);
  expect(validateSchema(schema, { value: false })).toEqual({
    value: [],
    _all: [],
  });
});

test('validateSchema: string minLength and maxLength', () => {
  const schema: Schema = { type: 'string', maxLength: 4, minLength: 2 };

  expect(hasErrors(validateSchema(schema, ''))).toEqual(true);
  expect(hasErrors(validateSchema(schema, 'A'))).toEqual(true);
  expect(hasErrors(validateSchema(schema, 'AA'))).toEqual(false);
  expect(hasErrors(validateSchema(schema, 'AAA'))).toEqual(false);
  expect(hasErrors(validateSchema(schema, 'AAAA'))).toEqual(false);
  expect(hasErrors(validateSchema(schema, 'AAAAA'))).toEqual(true);
});

test('validateSchema: string enum not required', () => {
  const schema: ObjectSchema = {
    properties: {
      name: {
        type: 'string',
        enum: ['A', 'B', 'C'],
      },
    },
  };

  expect(hasErrors(validateSchema(schema, undefined))).toEqual(false);
  expect(hasErrors(validateSchema(schema, null))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'A' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'B' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'C' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'D' }))).toEqual(true);
});

test('validateSchema: string enum required', () => {
  const schema: ObjectSchema = {
    properties: {
      name: {
        type: 'string',
        enum: ['A', 'B', 'C'],
      },
    },
    required: ['name'],
  };

  expect(hasErrors(validateSchema(schema, undefined))).toEqual(true);
  expect(hasErrors(validateSchema(schema, null))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { name: 'A' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'B' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'C' }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { name: 'D' }))).toEqual(true);
});

test('validateSchema: invalid schema', () => {
  // @ts-expect-error invalid schema
  const schema: Schema = { type: 'invalidType' };

  expect(() => validateSchema(schema, null)).toThrowError(
    `validateSchema() got invalid schema ${JSON.stringify(schema)}`,
  );
});

test('validateSchema: array contains', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      xs: {
        type: 'array',
        items: { type: 'number' },
        contains: {
          type: 'number',
          const: 2,
        },
      },
    },
  };

  expect(hasErrors(validateSchema(schema, { xs: [] }))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { xs: [3] }))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { xs: [3, 4] }))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { xs: [2] }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { xs: [2, 3] }))).toEqual(false);
});

test('validateSchema: integer', () => {
  const schema: Schema = {
    properties: {
      value: {
        type: 'integer',
      },
    },
  };

  expect(hasErrors(validateSchema(schema, { value: 1 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 1.2 }))).toEqual(true);
});

test('validateSchema: integer maximum and minimum', () => {
  const schema: Schema = {
    properties: {
      value: {
        type: 'integer',
        maximum: 3,
        minimum: 1,
      },
    },
  };

  expect(hasErrors(validateSchema(schema, { value: 0 }))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { value: 1 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 2 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 3 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 4 }))).toEqual(true);
});

test('validateSchema: number maximum and minimum', () => {
  const schema: Schema = {
    properties: {
      value: {
        type: 'number',
        maximum: 3.5,
        minimum: 1,
      },
    },
  };

  expect(hasErrors(validateSchema(schema, { value: 0 }))).toEqual(true);
  expect(hasErrors(validateSchema(schema, { value: 1 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 2 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 3 }))).toEqual(false);
  expect(hasErrors(validateSchema(schema, { value: 3.6 }))).toEqual(true);
});

test('validateSchema: null', () => {
  const schema: Schema = { type: 'null' };
  expect(hasErrors(validateSchema(schema, 'foo'))).toEqual(true);
  expect(hasErrors(validateSchema(schema, ''))).toEqual(true);
  expect(hasErrors(validateSchema(schema, null))).toEqual(false);
});

test.each([
  ['string', undefined],
  ['number', undefined],
  ['boolean', undefined],
  ['integer', undefined],
  ['integer', NaN],
  ['number', NaN],
] as const)(`validateSchema: %s required`, (type, value) => {
  const required: Schema = {
    type: 'object',
    properties: {
      value: {
        type,
      },
    },
    required: ['value'],
  };

  const notRequired: Schema = {
    type: 'object',
    properties: {
      value: {
        type,
      },
    },
  };

  expect(validateSchema(required, { value })).toEqual({
    value: ['errors.required'],
    _all: [],
  } as Errors<ObjectSchema>);

  expect(validateSchema(notRequired, { value })).toEqual({
    value: [],
    _all: [],
  } as Errors<ObjectSchema>);
});

test.each([['string'], ['number'], ['boolean'], ['integer']] as const)(
  `validateSchema: %s $bitiforms.errorMessages should be respected`,
  (type) => {
    const schema: Schema = {
      type: 'object',
      properties: {
        value: {
          type,
          $bitiforms: {
            errorMessages: {
              'errors.required': 'errors.mustBePresent',
            },
          },
        },
      },
      required: ['value'],
    };

    expect(validateSchema(schema, {})).toEqual({
      value: ['errors.mustBePresent'],
      _all: [],
    } as Errors<ObjectSchema>);
  },
);

test('validateSchema: oneOf', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      kind: {
        type: 'string',
        oneOf: [{ const: 'foo' }, { const: 'bar' }],
      },
    },
    required: ['kind'],
  };

  expect(validateSchema(schema, { kind: 'bar' })).toEqual({
    _all: [],
    kind: [],
  });

  expect(validateSchema(schema, { kind: 'baz' })).toEqual({
    _all: [],
    kind: [{ args: {}, message: 'errors.oneOf' }],
  });
});
