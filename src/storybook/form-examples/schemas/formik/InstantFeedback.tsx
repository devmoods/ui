import { type ObjectSchema } from '../../../../forms';

export const schema: ObjectSchema = {
  type: 'object',
  properties: {
    username: {
      type: 'string',
      minLength: 4,
      maxLength: 20,
    },
  },
};
