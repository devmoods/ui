import { type ObjectSchema } from '../../../../forms';

export const schema: ObjectSchema = {
  type: 'object',
  properties: {
    users: {
      type: 'array',
      title: 'Users',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name' },
          email: { type: 'string', title: 'Email', format: 'email' },
        },
        required: ['name', 'email'],
      },
      minItems: 1,
      $bitiforms: {
        errorMessages: {
          'errors.minItems': 'Add at least one friend',
        },
      },
    },
  },
};

export const widgets = {};
