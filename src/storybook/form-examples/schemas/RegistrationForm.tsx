import { useEffect } from 'react';
import { useAbortablePromise } from 'use-abortable-promise';

import {
  type BooleanSchema,
  defineSchema,
  type FieldProps,
  useFormValues,
} from '../../../forms';

export const schema = [
  defineSchema({
    title: 'GitHub registration form',
    type: 'object',
    required: ['username', 'email', 'password', '_usernameIsAvailable'],
    properties: {
      username: {
        type: 'string',
        title: 'Username',
        minLength: 3,
        $bitiforms: { autoComplete: 'username' },
      },
      _usernameIsAvailable: {
        type: 'boolean',
        enum: [true],
        $bitiforms: {
          widget: 'CheckAvailabilityWidget',
        },
      },
      email: {
        type: 'string',
        title: 'Email address',
        format: 'email',
        $bitiforms: { autoComplete: 'email' },
      },
      password: {
        type: 'string',
        title: 'Password',
        minLength: 8,
        $bitiforms: {
          widget: 'PasswordWidget',
          autoComplete: 'new-password',
        },
        description:
          "Make sure it's at least 15 characters OR at least 8 characters including a number and a lowercase letter.",
      },
      emailPreferences: {
        type: 'object',
        properties: {
          productUpdates: {
            type: 'boolean',
            default: false,
            title:
              'Send me occasional product updates, announcements, and offers.',
          },
        },
        title: 'Email preferences',
        $bitiforms: {
          widget: 'CheckboxGroupWidget',
        },
      },
    },
  }),
];

function CheckAvailabilityWidget({
  name,
  onChange,
}: FieldProps<BooleanSchema>) {
  const { username } = useFormValues<(typeof schema)[0]>();
  const [result] = useAbortablePromise(async () => {
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 500));
    return !!(username && ['hello'].includes(username));
  }, [username]);

  useEffect(() => {
    onChange({ target: { name, value: result.data } });
  }, [name, onChange, result]);

  if (!username) {
    return null;
  }

  return (
    <span>
      {result.data == null
        ? 'Checking availability...'
        : result.data
          ? 'Available!'
          : 'Not available 😐'}
    </span>
  );
}

export const widgets = { CheckAvailabilityWidget };
