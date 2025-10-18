import { defineSchema } from '../../types';
import { attachMetadataSchemaModifier, modifySchema } from '../modify';

test('modifySchema', () => {
  const result = modifySchema(
    defineSchema({
      type: 'object',
      properties: {
        foo: { type: 'string' },
      },
    }),
    (x) => x,
  );

  expect(result).toEqual({
    properties: {
      foo: {
        type: 'string',
      },
    },
    type: 'object',
  });
});

test('modifySchema', () => {
  const modifed = modifySchema(
    defineSchema({
      properties: {
        name: { type: 'string' },
        plan: {
          type: 'string',
          oneOf: [{ const: 'regular' }, { const: 'premium' }],
        },
        skills: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['typescript', 'javascript', 'python'],
          },
        },
        password: {
          type: 'string',
          minLength: 8,
          $bitiforms: { widget: 'PasswordWidget' },
        },
        // Empty object
        extras: {
          required: [],
          anyOf: [{ properties: { a: { type: 'string' } } }],
        },
        extras2: {
          required: [],
          oneOf: [{ properties: { a: { type: 'string' } } }],
        },
      },
      allOf: [
        {
          properties: {
            age: {
              type: 'number',
            },
          },
          if: {
            properties: {
              age: { minimum: 15 },
            },
            required: ['age'],
          },
          then: {
            properties: {
              ageRequirement: {
                const: true,
              },
            },
          },
          else: {
            properties: {
              ageRequirement: {
                const: false,
              },
            },
          },
        },
      ],
    }),
    attachMetadataSchemaModifier({
      'plan.description': 'The plan you want to subscribe to',
      'password.$bitiforms': {
        widgetProps: {},
      },
    }),
  );

  expect(modifed).toMatchInlineSnapshot(`
    {
      "$bitiforms": {
        "propertyOrder": [
          "name",
          "plan",
          "skills",
          "password",
          "extras",
          "extras2",
        ],
      },
      "allOf": [
        {
          "$bitiforms": {
            "propertyOrder": [
              "age",
            ],
          },
          "description": undefined,
          "else": {
            "$bitiforms": {
              "propertyOrder": [
                "ageRequirement",
              ],
            },
            "description": undefined,
            "properties": {
              "ageRequirement": {
                "const": false,
                "description": undefined,
                "title": undefined,
              },
            },
            "title": undefined,
          },
          "if": {
            "properties": {
              "age": {
                "minimum": 15,
              },
            },
            "required": [
              "age",
            ],
          },
          "properties": {
            "age": {
              "description": undefined,
              "title": undefined,
              "type": "number",
            },
          },
          "then": {
            "$bitiforms": {
              "propertyOrder": [
                "ageRequirement",
              ],
            },
            "description": undefined,
            "properties": {
              "ageRequirement": {
                "const": true,
                "description": undefined,
                "title": undefined,
              },
            },
            "title": undefined,
          },
          "title": undefined,
        },
      ],
      "description": undefined,
      "properties": {
        "extras": {
          "anyOf": [
            {
              "$bitiforms": {
                "propertyOrder": [
                  "a",
                ],
              },
              "description": undefined,
              "properties": {
                "a": {
                  "description": undefined,
                  "title": undefined,
                  "type": "string",
                },
              },
              "title": undefined,
            },
          ],
          "description": undefined,
          "required": [],
          "title": undefined,
        },
        "extras2": {
          "description": undefined,
          "oneOf": [
            {
              "$bitiforms": {
                "propertyOrder": [
                  "a",
                ],
              },
              "description": undefined,
              "properties": {
                "a": {
                  "description": undefined,
                  "title": undefined,
                  "type": "string",
                },
              },
              "title": undefined,
            },
          ],
          "required": [],
          "title": undefined,
        },
        "name": {
          "description": undefined,
          "title": undefined,
          "type": "string",
        },
        "password": {
          "$bitiforms": {
            "widget": "PasswordWidget",
            "widgetProps": {},
          },
          "description": undefined,
          "minLength": 8,
          "title": undefined,
          "type": "string",
        },
        "plan": {
          "description": "The plan you want to subscribe to",
          "oneOf": [
            {
              "const": "regular",
            },
            {
              "const": "premium",
            },
          ],
          "title": undefined,
          "type": "string",
        },
        "skills": {
          "description": undefined,
          "items": {
            "$enumNames": [
              "typescript",
              "javascript",
              "python",
            ],
            "description": undefined,
            "enum": [
              "typescript",
              "javascript",
              "python",
            ],
            "title": undefined,
            "type": "string",
          },
          "title": undefined,
          "type": "array",
        },
      },
      "title": undefined,
    }
  `);
});
