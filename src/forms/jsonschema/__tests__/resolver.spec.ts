import { type ObjectSchema } from '../../types';
import { mergeObjectSchemas, resolveBaseSchema } from '../validator';

type InvalidSchemaOnPurpose = any;

test('should resolve boolean if-then-else conditions', () => {
  const schema: ObjectSchema[] = [
    {
      type: 'object',
      properties: {
        isReady: {
          type: 'boolean',
        },
      },
      required: ['isReady'],
      if: {
        properties: {
          isReady: {
            type: 'boolean',
            enum: [true],
          },
        },
        required: ['isReady'],
      },
      then: {
        properties: {
          conditionalStringProperty: {
            type: 'string',
          },
        },
        required: ['conditionalStringProperty'],
      },
    },
  ];

  expect(resolveBaseSchema(schema, { isReady: false })).toEqual([
    {
      type: 'object',
      properties: {
        isReady: { type: 'boolean' },
      },
      $bitiforms: {},
      required: ['isReady'],
    },
  ]);

  expect(resolveBaseSchema(schema, { isReady: true })).toEqual([
    {
      type: 'object',
      properties: {
        isReady: { type: 'boolean' },
        conditionalStringProperty: { type: 'string' },
      },
      $bitiforms: {},
      required: ['isReady', 'conditionalStringProperty'],
    },
  ]);

  expect(resolveBaseSchema(schema, { isReady: null })).toEqual([
    {
      type: 'object',
      properties: {
        isReady: { type: 'boolean' },
      },
      $bitiforms: {},
      required: ['isReady'],
    },
  ]);
});

test('should remove empty schemas', () => {
  const schema: ObjectSchema[] = [
    { type: 'object', properties: {} },
    { type: 'object', properties: {}, allOf: [] },
    { allOf: [] },
    { properties: {} },
    { type: 'object' },
    { required: [] },
  ];

  expect(resolveBaseSchema(schema, {})).toEqual([]);
});

test('should merge required property for object schemas', () => {
  const schema: ObjectSchema[] = [
    {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
      required: ['a'],
      if: {
        properties: {
          a: {
            type: 'string',
            enum: ['123'],
          },
        },
      },
      then: {
        required: ['b'],
      },
      else: {
        required: [],
      },
    },
  ];

  expect(resolveBaseSchema(schema, { a: '12' })[0].required).toEqual(['a']);
  expect(resolveBaseSchema(schema, { a: '123' })[0].required).toEqual([
    'a',
    'b',
  ]);
});

test('should merge required defined in allOf', () => {
  const schema: ObjectSchema[] = [
    {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
      },
      allOf: [
        {
          type: 'object',
          properties: {},
          required: ['a'],
        },
        {
          type: 'object',
          properties: {},
          required: ['b'],
          allOf: [
            {
              properties: { c: { type: 'boolean' } },
              required: ['c'],
            },
          ],
        },
      ],
    },
  ];

  expect(resolveBaseSchema(schema, {})[0].required).toEqual(['a', 'b', 'c']);
});

test('if: must include `then` or `else`', () => {
  expect(() =>
    resolveBaseSchema(
      {
        type: 'object',
        properties: {},
        if: { properties: { a: { type: 'string', enum: ['value'] } } },
      },
      {},
    ),
  ).toThrow();
});

test('if: `then` must be object schema', () => {
  const schema: InvalidSchemaOnPurpose = [
    {
      type: 'object',
      properties: { a: { type: 'boolean' } },
      if: {
        properties: {
          a: { type: 'boolean', enum: [true] },
        },
      },
      then: {
        type: 'string',
        enum: ['foo'],
      },
    },
  ];

  expect(() => resolveBaseSchema(schema, { a: true })).toThrow();
});

test('if: condition must be valid', () => {
  const schema: ObjectSchema[] = [
    {
      type: 'object',
      properties: {},
      if: {},
      then: {
        properties: {
          bar: { type: 'string' },
        },
      },
      else: null,
    },
  ];

  expect(() => resolveBaseSchema(schema, { a: true })).toThrow();
});

test('if: `then` and `else` must be object schemas', () => {
  const schema: InvalidSchemaOnPurpose = [
    {
      type: 'object',
      properties: {},
      if: {
        properties: {
          a: { type: 'string', enum: ['123'] },
        },
      },
      then: {
        properties: {},
      },
      else: {
        type: 'number',
      },
    },
  ];

  expect(() => resolveBaseSchema(schema, { a: '321' })).toThrow();
});

test('using if without properties', () => {
  const schema: ObjectSchema[] = [
    {
      type: 'object',
      properties: {},
      if: {
        type: 'object',
      },
      then: { properties: { b: { type: 'number' } } },
    },
  ];

  expect(resolveBaseSchema(schema, { a: '321' })[0].properties).toEqual({
    b: { type: 'number' },
  });
});

test('evaluate with empty values', () => {
  const schema: ObjectSchema[] = [];
  expect(resolveBaseSchema(schema, undefined)).toEqual([]);
  expect(resolveBaseSchema(schema, null)).toEqual([]);
});

test('basic object', () => {
  expect(
    resolveBaseSchema(
      {
        type: 'object',
        properties: { name: { type: 'string' } },
      },

      {},
    ),
  ).toMatchInlineSnapshot(`
    [
      {
        "$bitiforms": {},
        "properties": {
          "name": {
            "type": "string",
          },
        },
        "required": [],
        "type": "object",
      },
    ]
  `);
});

test('resolveBaseSchema incomplete schema should throw', () => {
  expect(() => {
    resolveBaseSchema({ type: 'object', properties: {} }, {});
  }).toThrow();

  expect(() => {
    resolveBaseSchema({ type: 'object' }, {});
  }).toThrow();
});

test('evaluate with allOf should skip non objects', () => {
  const schema: InvalidSchemaOnPurpose = [
    {
      type: 'object',
      properties: {},
      allOf: [
        {
          type: 'object',
          properties: { a: { type: 'number' } },
        },
        {
          type: 'string',
        },
      ],
    },
  ];

  expect(resolveBaseSchema(schema, {})[0].properties).toEqual({
    a: { type: 'number' },
  });
});

test('a lot of ifs inside allOf', () => {
  const schema: ObjectSchema = {
    type: 'object',
    allOf: [
      {
        type: 'object',
        properties: {
          a: {
            type: 'string',
          },
        },
        allOf: [
          {
            properties: {},
            if: {
              properties: { a: { type: 'string', const: 'A' } },
              required: ['a'],
            },
            then: {
              properties: { aa: { type: 'number' } },
              required: ['aa'],
            },
          },
        ],
        required: ['a'],
      },
      { type: 'object', properties: { b: { type: 'string' } } },
    ],
  };

  expect(resolveBaseSchema(schema, {})).toMatchInlineSnapshot(`
    [
      {
        "$bitiforms": {},
        "properties": {
          "a": {
            "type": "string",
          },
        },
        "required": [
          "a",
        ],
        "type": "object",
      },
      {
        "$bitiforms": {},
        "properties": {
          "b": {
            "type": "string",
          },
        },
        "required": [],
        "type": "object",
      },
    ]
  `);

  expect(resolveBaseSchema(schema, { a: 'A' })).toMatchInlineSnapshot(`
    [
      {
        "$bitiforms": {},
        "properties": {
          "a": {
            "type": "string",
          },
          "aa": {
            "type": "number",
          },
        },
        "required": [
          "a",
          "aa",
        ],
        "type": "object",
      },
      {
        "$bitiforms": {},
        "properties": {
          "b": {
            "type": "string",
          },
        },
        "required": [],
        "type": "object",
      },
    ]
  `);
});

test('complex if then else', () => {
  const schema: ObjectSchema = {
    type: 'object',
    allOf: [
      {
        properties: { a: { type: 'boolean' } },
        if: { properties: { a: { const: true } } },
        then: {
          allOf: [
            {
              properties: { aa: { type: 'string' } },
              required: ['aa'],
              if: { properties: { aa: { const: 'yes' } } },
              then: {
                properties: { aaa: { type: 'number' } },
                required: ['aaa'],
              },
            },
          ],
        },
        else: {
          properties: { ab: { type: 'number' } },
          if: { properties: { a: { const: false } } },
          // @ts-expect-error invalid schema
          then: null,
          required: ['ab'],
        },
        required: ['a'],
      },
      { properties: { b: { type: 'boolean' } } },
      { properties: { c: { type: 'boolean' } }, allOf: [] },
    ],
  };
  // TODO: Make undefined const follow spec
  expect(resolveBaseSchema(schema, {})).toMatchSnapshot();
  expect(resolveBaseSchema(schema, { a: true, aa: 'yes' })).toMatchSnapshot();
});

test('merge empty object schemas', () => {
  const schemas: ObjectSchema[] = [
    { type: 'object', properties: {} },
    { type: 'object', properties: {} },
    { type: 'object', properties: {}, allOf: [] },
  ];

  expect(mergeObjectSchemas(schemas)).toEqual({
    type: 'object',
    properties: {},
  });
});

test('merge non-empty object schemas', () => {
  const schemas: ObjectSchema[] = [
    { type: 'object', properties: { a: { type: 'string' } }, required: ['a'] },
    { type: 'object', properties: { b: { type: 'string' } }, required: ['b'] },
  ];

  expect(mergeObjectSchemas(schemas)).toMatchInlineSnapshot(`
    {
      "properties": {
        "a": {
          "type": "string",
        },
        "b": {
          "type": "string",
        },
      },
      "required": [
        "a",
        "b",
      ],
      "type": "object",
    }
  `);
});

test('allOf with titles inside', () => {
  const schema: ObjectSchema = {
    properties: {
      user: {
        type: 'object',
        properties: { name: { type: 'string', title: 'Name' } },
        allOf: [
          {
            properties: { email: { type: 'string', title: 'Email' } },
          },
        ],
      },
    },
    allOf: [
      {
        properties: {
          friend: { type: 'object', properties: { name: { type: 'string' } } },
        },
      },
    ],
  };

  expect(resolveBaseSchema(schema, {})).toMatchSnapshot();
});

test('nested if inside object', () => {
  const schema: ObjectSchema[] = [
    {
      properties: {
        front: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: ['A', 'B'] },
          },
          if: { properties: { type: { const: 'A' } } },
          then: {
            properties: {
              racks: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
    },
  ];
  expect(resolveBaseSchema(schema, { front: { type: 'A' } }))
    .toMatchInlineSnapshot(`
    [
      {
        "$bitiforms": {},
        "properties": {
          "front": {
            "$bitiforms": {},
            "properties": {
              "racks": {
                "items": {
                  "type": "string",
                },
                "type": "array",
              },
              "type": {
                "enum": [
                  "A",
                  "B",
                ],
                "type": "string",
              },
            },
            "required": [],
            "type": "object",
          },
        },
        "required": [],
        "type": "object",
      },
    ]
  `);
});
