import { type ObjectSchema } from '../../../../forms';

export const schema: ObjectSchema = {
  type: 'object',
  properties: {
    picked: {
      type: 'string',
      enum: ['One', 'Two'],
    },
  },
  required: ['picked'],
};

export const widgets = {};
