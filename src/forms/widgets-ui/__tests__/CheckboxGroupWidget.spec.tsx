import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import {
  type ArraySchema,
  type BooleanSchema,
  type ObjectSchema,
  type StringSchema,
} from '../../index.js';
import {
  CheckboxGroupWidget,
  type CheckboxGroupWidgetProps,
  getCheckboxGroupOptions,
} from '../CheckboxGroupWidget';

const defaultProps: CheckboxGroupWidgetProps = {
  id: 'mc',
  name: 'mc',
  path: 'mc',
  onChange: () => {},
  errors: {
    _all: [],
  },
  schema: { type: 'array', items: { type: 'string', enum: ['A', 'B'] } },
  value: [],
};

const CONSENTS = {
  TERMS: 'I accept the terms',
  CONTACT: 'I accept being contacted by email',
};

const arraySchema: ArraySchema<StringSchema> = {
  type: 'array',
  title: 'Consents',
  description: 'Some longer help',
  items: {
    type: 'string',
    enum: Object.keys(CONSENTS),
    $enumNames: Object.values(CONSENTS),
  },
};

const objectSchema: ObjectSchema<{ [key: string]: BooleanSchema }> = {
  type: 'object',
  title: 'Consents',
  description: 'Some longer help',
  properties: Object.keys(CONSENTS).reduce<{ [key: string]: any }>(
    (acc, consent) => {
      acc[consent] = {
        type: 'boolean',
        title: CONSENTS[consent as keyof typeof CONSENTS],
      };
      return acc;
    },
    {},
  ),
  allOf: [
    { properties: { TERMS: { const: true } } },
    { properties: { CONTACT: { const: true } } },
  ],
};

test('<CheckboxGroupWidget /> should have equal output for array and object schemas', () => {
  const { container: arrayContainer } = render(
    <CheckboxGroupWidget {...defaultProps} value={[]} schema={arraySchema} />,
  );

  const { container: objectContainer } = render(
    <CheckboxGroupWidget {...defaultProps} value={{}} schema={objectSchema} />,
  );

  expect(arrayContainer.innerHTML).toEqual(objectContainer.innerHTML);
});

test('<CheckboxGroupWidget /> should update object', async () => {
  const onChange = vi.fn();

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={{ CONTACT: false }}
      onChange={onChange}
      schema={objectSchema}
    />,
  );

  await userEvent.click(screen.getByLabelText(/email/i));

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'mc',
      value: {
        CONTACT: true,
      },
    },
  });
});

test('<CheckboxGroupWidget /> should update array', async () => {
  const onChange = vi.fn();

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={[]}
      onChange={onChange}
      schema={arraySchema}
    />,
  );

  await userEvent.click(screen.getByLabelText(/email/i));

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: defaultProps.name,
      value: ['CONTACT'],
    },
  });
});

test('<CheckboxGroupWidget /> should update array', async () => {
  const onChange = vi.fn();

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={['CONTACT']}
      onChange={onChange}
      schema={arraySchema}
    />,
  );

  await userEvent.click(screen.getByLabelText(/email/i));

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({
    target: { name: 'mc', value: [] },
  });
});

test('<CheckboxGroupWidget /> should show general errors for arrays', async () => {
  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={['TERMS']}
      errors={{ items: [], all: ['errors.minItems'] }}
      schema={{ ...arraySchema, minItems: 2 }}
    />,
  );

  await userEvent.click(screen.getByText('I accept the terms'));
  await userEvent.tab();

  expect(screen.queryByText('errors.minItems')).toBeInTheDocument();
});

test('<CheckboxGroupWidget /> should show errors for objects', async () => {
  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={{ CONTACT: false }}
      errors={{ _all: ['required'], CONTACT: ['required'] }}
      schema={objectSchema}
    />,
  );

  await userEvent.click(screen.getByText('I accept the terms'));
  await userEvent.tab();

  await screen.findByText('errors.checkboxGroup.invalid');
});

test('<CheckboxGroupWidget /> weird schemas', () => {
  render(
    <CheckboxGroupWidget
      {...defaultProps}
      errors={{ _all: [] }}
      schema={{ type: 'object', allOf: [] }}
    />,
  );

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      value={{}}
      // @ts-expect-error invalid schema
      errors={undefined}
      schema={{ type: 'object', allOf: [] }}
    />,
  );

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      errors={{ _all: [] }}
      schema={{
        type: 'array',
        items: { type: 'string', enum: [] },
      }}
    />,
  );

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      errors={{ _all: [] }}
      schema={{
        type: 'array',
        items: { type: 'string', enum: ['a'] },
      }}
    />,
  );

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      errors={{ _all: [] }}
      schema={{
        type: 'array',
        items: { type: 'string', enum: ['a'], $enumNames: [] },
      }}
    />,
  );

  render(
    <CheckboxGroupWidget
      {...defaultProps}
      errors={{ _all: [] }}
      schema={{
        type: 'array',
        items: { type: 'string', enum: ['a'], $enumNames: ['A'] },
      }}
    />,
  );
});

test('getCheckboxGroupOptions()', () => {
  expect(getCheckboxGroupOptions({ type: 'number' })).toEqual([]);
});
