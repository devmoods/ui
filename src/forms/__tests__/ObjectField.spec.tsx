import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { renderWithFormConfig } from './test-utils';

import { Form } from '../Form';
import { ObjectField } from '../ObjectField';
import { defineSchema } from '../types';

const schema = defineSchema({
  type: 'object',
  properties: {
    user: {
      type: 'object',
      title: 'User attributes',
      description: 'Provide some user data',
      properties: {
        name: { type: 'string', title: 'Name' },
        email: { type: 'string', format: 'email', title: 'Email' },
      },
    },
  },
});

test('ObjectField', async () => {
  const onSubmitFn = vi.fn();

  let values: any;
  renderWithFormConfig(
    <Form
      name="test"
      onFormValuesChanged={(_values) => (values = _values)}
      schema={schema}
      onSubmit={onSubmitFn}
      render={({ steps, onSubmit }) => (
        <form onSubmit={onSubmit} noValidate>
          <ObjectField {...steps[0].fields.user} />
          <button type="submit">Submit</button>
        </form>
      )}
    />,
  );

  expect(values).toEqual({ user: { name: '', email: '' } });
  expect(screen.getByText('User attributes')).toBeInTheDocument();
  expect(screen.getByText('Name')).toBeInTheDocument();
  expect(screen.getByText('Provide some user data')).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText('Name'), 'Mike');
  expect(values).toEqual({
    user: { name: 'Mike', email: '' },
  });

  await userEvent.type(screen.getByLabelText('Email'), 'mike@example.com');
  expect(values).toEqual({
    user: { name: 'Mike', email: 'mike@example.com' },
  });
});
