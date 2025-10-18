import { modifySchema } from '@devmoods/forms';
import { type } from 'arktype';

import { fromArktype, withOptions } from '../utils';

export const user = type({
  username: 'string>=3',
  password: 'string>=8',
});

export const schema = modifySchema(
  fromArktype(user),
  withOptions({
    $bitiforms: { propertyOrder: ['username', 'password'] },
    'username.title': 'Username',
    'password.title': 'Password',
    'password.description': 'Password must be at least 8 characters',
    'password.$bitiforms': {
      widget: 'PasswordWidget',
    },
  }),
);

export const widgets = {};
