import { type ObjectSchema } from '../../../../forms';

export const schema: ObjectSchema = {
  type: 'object',
  properties: {
    username: {
      type: 'string',
      title: 'Username',
      description: '4 to 20 characters.',
      minLength: 4,
      maxLength: 20,
    },
  },
};
