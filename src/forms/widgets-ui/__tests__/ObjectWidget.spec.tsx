import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { widgets } from '..';
import {
  defineSchema,
  FormConfigProvider,
  UpdateValuesContext,
  type ObjectSchema,
} from '../../index.js';
import { ObjectWidget, type ObjectWidgetProps } from '../ObjectWidget';

const schema = defineSchema({
  type: 'object',
  properties: {
    name: { type: 'string', title: 'Name' },
    email: { type: 'string', format: 'email', title: 'Email' },
  },
});

const defaultProps: ObjectWidgetProps<typeof schema> = {
  onChange: () => {},
  errors: {
    _all: [],
  } as any,
  value: {} as any,
  id: 'person',
  path: 'person',
  name: 'person',
  schema,
};

test('<ObjectWidget /> should call updateValues', async () => {
  const updateValues = vi.fn();
  render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ObjectWidget
          {...defaultProps}
          value={{ name: '', email: 'test@example.com' }}
        />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );

  const user = userEvent.setup();
  await user.click(screen.getByLabelText('Name'));
  await user.paste('Ola Nordmann');

  expect(updateValues).toHaveBeenCalled();
});

test('<ObjectWidget /> should render fields for its properties', () => {
  const updateValues = vi.fn();
  const { container } = render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ObjectWidget {...defaultProps} />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );

  expect(container.querySelector('#person_name')).toBeInTheDocument();
  expect(container.querySelector('#person_email')).toBeInTheDocument();
});

test('<ObjectWidget /> without properties', () => {
  const updateValues = vi.fn();
  render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ObjectWidget
          {...(defaultProps as ObjectWidgetProps<ObjectSchema<{}>>)}
          schema={{ required: [] }}
        />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );
});
