import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { renderWithFormConfig } from './test-utils';

import { ArrayField, type ArrayFieldProps } from '../ArrayField';
import { Field } from '../Field';
import { Form } from '../Form';
import { defineSchema, type SubmitHandler } from '../types';

const baseSchema = defineSchema({
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', title: 'Name' },
          amount: { type: 'number' },
        },
      },
    },
  },
});

function ArrayWidget(props: ArrayFieldProps) {
  return (
    <ArrayField
      {...props}
      renderItem={({ fields, onRemove, index }) => (
        <>
          {Object.keys(fields).map((field) => (
            <Field key={field} {...fields[field]} />
          ))}
          <button type="button" onClick={onRemove}>
            Remove item {index}
          </button>
        </>
      )}
      renderAddButton={({ disabled, onClick }) => (
        <button type="button" disabled={disabled} onClick={onClick}>
          Add item
        </button>
      )}
      renderContainer={({ schema, id, name, children, errors }) => {
        return (
          <div data-bitiforms-array-field={name}>
            {schema.title && (
              <h3
                id={`${id}_title`}
                className="dmk-text-title2 dmk-margin-bottom-s"
              >
                {schema.title}
              </h3>
            )}

            {schema.description && (
              <div id={`${id}_description`}>{schema.description}</div>
            )}

            {errors && <div>{errors}</div>}

            {children}
          </div>
        );
      }}
    />
  );
}

test('ArrayField', async () => {
  const onSubmitFn: SubmitHandler<typeof baseSchema> = vi.fn();

  let values: any;
  renderWithFormConfig(
    <Form
      name="test"
      onFormValuesChanged={(_values) => (values = _values)}
      schema={baseSchema}
      onSubmit={onSubmitFn}
      render={({ steps, onSubmit }) => (
        <form onSubmit={onSubmit} noValidate>
          {steps.flatMap((step) => {
            return Object.keys(step.fields).map((field) => {
              return <Field key={field} {...step.fields[field]} />;
            });
          })}

          <button type="submit">Submit</button>
        </form>
      )}
    />,
    { ArrayWidget },
  );

  await userEvent.click(screen.getByText('Add item'));
  await userEvent.click(screen.getByText('Add item'));
  await userEvent.click(screen.getByText('Add item'));
  await userEvent.click(screen.getByText('Remove item 0'));
  await userEvent.click(screen.getByText('Submit'));

  await waitFor(() => true);

  expect(values.items.length).toEqual(2);
  expect(onSubmitFn).toHaveBeenCalled();

  await userEvent.type(screen.getAllByText('Name')[0], 'Steve');
  await userEvent.type(screen.getAllByText('Name')[1], 'John');

  await waitFor(() => true);

  expect(values.items[0].name).toEqual('Steve');
  expect(values.items[1].name).toEqual('John');
});
