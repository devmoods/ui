import {
  type BooleanSchema,
  type IntegerSchema,
  type NumberSchema,
  type ObjectSchema,
  type Schema,
  type StringSchema,
} from '../../types';
import { guid } from '../../utils';
import { populateValues, removeRedundantValues } from '../populator';

beforeEach(() => {
  guid.reset();
});

describe('populateValues', () => {
  const baseSchema: Schema = {
    type: 'object',
    properties: {
      id: {
        type: 'string',
      },
      me: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
          },
          age: {
            type: 'number',
          },
        },
      },
      isCool: {
        type: 'boolean',
        const: true,
      },
      possessions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: {
              type: 'number',
              default: 100,
            },
          },
        },
      },
    },
  };

  it('should create an object with sensible values when initial is empty', () => {
    expect(populateValues(baseSchema, {})).toMatchSnapshot();
  });

  it('should use given default values when possible', () => {
    expect(
      populateValues(baseSchema, {
        id: 'hanse',
        possessions: [{}],
        me: {
          age: 28,
        },
      }),
    ).toMatchSnapshot();
  });

  it('should use default property from schema', () => {
    expect(
      populateValues(
        {
          type: 'number',
          default: 0,
        },
        undefined,
      ),
    ).toEqual(0);
  });

  it('should infer default values when nothing explicit given', () => {
    expect(
      populateValues(
        {
          type: 'object',
          properties: {
            number: { type: 'number' },
            integer: { type: 'integer' },
            string: { type: 'string' },
            boolean: { type: 'boolean' },
            array: { type: 'array', items: { type: 'boolean' } },
            object: { type: 'object', properties: {} },
          },
        },
        undefined,
      ),
    ).toEqual({
      number: null,
      boolean: null,
      integer: null,
      string: '',
      array: [],
      object: {},
    });

    expect(() => {
      // @ts-expect-error invalid schema
      populateValues({ type: 'invalid' }, undefined);
    }).toThrow('getDefaultValue invalid schema {"type":"invalid"}');
  });

  it('should infer default values for objects inside arrays', () => {
    const values = populateValues(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            interests: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      [
        {
          _id: 2,
          name: '',
          interests: ['programming'],
        },
        // @ts-expect-error invalid schema
        undefined,
      ],
    );

    expect(values).toEqual([
      { _id: 2, name: '', interests: ['programming'] },
      { _id: 1, name: '', interests: [] },
    ]);
  });

  it('should infer object schemas with undefined properties', () => {
    expect(populateValues({ type: 'object', required: [] }, undefined)).toEqual(
      {},
    );
  });

  it('should evaluate array items', () => {
    expect(
      populateValues(
        {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              a: { type: 'string' },
              b: { type: 'string' },
            },
            if: {
              properties: {
                a: { type: 'string', enum: ['123'] },
              },
            },
            then: {
              properties: { c: { type: 'string' } },
            },
          },
        },
        [{ a: '123', b: '' }],
      ),
    ).toContainEqual({ _id: 1, a: '123', b: '', c: '' });
  });

  it('should not override existing values', () => {
    const values = { additional: 'bar' };
    const schema: ObjectSchema = {
      type: 'object',
      properties: { bar: { type: 'string' } },
    };

    expect(populateValues(schema, values)).toEqual({
      additional: 'bar',
      bar: '',
    });
  });

  it('should prefer const values for number schemas', () => {
    const schema: NumberSchema = { type: 'number', const: 10 };
    const values = 12;

    expect(populateValues(schema, values)).toEqual(10);
  });

  it('should prefer const values for number schemas', () => {
    const schema: IntegerSchema = { type: 'integer', const: 10 };
    const values = 12;

    expect(populateValues(schema, values)).toEqual(10);
  });

  it('should prefer const values for boolean schemas', () => {
    const schema: BooleanSchema = { type: 'boolean', const: false };
    const values = true;

    expect(populateValues(schema, values)).toEqual(false);
  });

  it('should prefer const values for string schemas', () => {
    const schema: StringSchema = { type: 'string', const: 'constant' };
    const values = 'dirty value';

    expect(populateValues(schema, values)).toEqual('constant');
  });

  it('should treat null and undefined as non-existant value', () => {
    const schema: Schema = { type: 'string', default: '1234' };

    expect(populateValues(schema, '4321')).toEqual('4321');
    expect(populateValues(schema, null)).toEqual('1234');
    expect(populateValues(schema, undefined)).toEqual('1234');
  });

  it('should support nullschemas', () => {
    expect(populateValues({ type: 'null' }, undefined)).toEqual(null);
  });
});

test('removeRedundantValues(): unit', () => {
  const schema = {
    type: 'object',
    properties: {},
  } satisfies Schema;

  expect(removeRedundantValues(schema, {})).toEqual({});
  expect(removeRedundantValues(schema, null)).toEqual({});
});

test('removeRedundantValues(): simple object', () => {
  const schema = {
    type: 'object',
    properties: {
      a: {
        type: 'string',
      },
    },
  } as Schema;

  expect(removeRedundantValues(schema, { a: 1, b: 2 })).toEqual({ a: 1 });
});

test('removeRedundantValues(): inside arrays', () => {
  const schema = {
    type: 'object',
    properties: {
      users: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
          },
        },
      },
    },
  } as Schema;

  expect(
    removeRedundantValues(schema, {
      users: [
        {
          name: 'john',
          email: 'john@test.com',
        },
      ],
      guests: [],
    }),
  ).toEqual({
    users: [{ name: 'john' }],
  });
});

test('removeRedundantValues(): array should work with falsy values', () => {
  const schema: Schema = { type: 'array', items: { type: 'string' } };

  expect(removeRedundantValues(schema, null)).toEqual([]);
  expect(removeRedundantValues(schema, undefined)).toEqual([]);
  expect(removeRedundantValues(schema, [])).toEqual([]);
});

test('removeRedundantValues(): object without properties', () => {
  expect(removeRedundantValues({ type: 'object' }, { a: 1 })).toEqual({});
});

test('removeRedundantValues(): format sanitizer', () => {
  expect(
    removeRedundantValues(
      { type: 'string', format: 'credit-card-number' },
      '	4111 1111 1111 1111     ',
    ),
  ).toEqual('4111111111111111');
});
