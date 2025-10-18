import { type ObjectSchema } from '@devmoods/forms';

export const schema: ObjectSchema[] = [
  {
    title: 'A list of tasks',
    type: 'object',
    required: ['title'],
    properties: {
      title: {
        type: 'string',
        title: 'Task list title',
      },
      tasks: {
        type: 'array',
        title: 'Tasks',
        items: {
          type: 'object',
          required: ['title'],
          properties: {
            title: {
              type: 'string',
              title: 'Title',
              description: 'A sample title',
            },
            details: {
              type: 'string',
              title: 'Task details',
              description: 'Enter the task details',
            },
            done: {
              type: 'boolean',
              title: 'Done?',
              default: false,
            },
            extras: {
              type: 'array',
              title: 'Extras',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string', title: 'Extra name' },
                  attributes: {
                    type: 'array',
                    title: 'Attributes',
                    description: 'Insane nesting with this one',
                    items: {
                      type: 'object',
                      properties: { amount: { type: 'number' } },
                    },
                  },
                },
                required: ['name'],
              },
            },
          },
        },
      },
    },
  },
];

export const widgets = {};
