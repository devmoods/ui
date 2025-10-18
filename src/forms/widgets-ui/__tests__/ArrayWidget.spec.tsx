import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { widgets } from '..';
import {
  FormConfigProvider,
  RevealErrorsContext,
  UpdateValuesContext,
} from '../../index.js';
import { ArrayWidget, type ArrayWidgetProps } from '../ArrayWidget';

const defaultProps: ArrayWidgetProps = {
  onChange: () => {},
  errors: {
    all: [],
    items: [],
  },
  value: [],
  id: 'items',
  path: 'items',
  name: 'items',
  schema: {
    type: 'array',
    title: 'Items',
    description: 'A list of items',
    items: {
      type: 'object',
      properties: {
        description: { type: 'string', title: 'Description' },
      },
    },
  },
};

const EXAMPLE_VALUES = [
  {
    _id: 1,
    description: 'A bag from Samsonite',
  },
  {
    _id: 3,
    description: 'Ray-Ban Wayfarer',
  },
];

test('<ArrayWidget /> should render items', () => {
  const updateValues = vi.fn();
  const { container } = render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ArrayWidget {...defaultProps} value={EXAMPLE_VALUES} />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );

  expect(container.querySelector('#items__description__1')).toHaveValue(
    'A bag from Samsonite',
  );

  expect(container.querySelector('#items__description__3')).toHaveValue(
    'Ray-Ban Wayfarer',
  );
});

test('<ArrayWidget /> should call onChange with an array of items', async () => {
  const updateValues = vi.fn();
  const { container } = render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ArrayWidget {...defaultProps} value={EXAMPLE_VALUES} />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );

  const input = container.querySelector(
    '#items__description__3',
  ) as HTMLInputElement;

  await userEvent.clear(input);

  expect(updateValues).toHaveBeenCalled();
});

test('<ArrayWidget /> should update', async () => {
  const updateValues = vi.fn();
  const { container } = render(
    <FormConfigProvider widgets={widgets}>
      <UpdateValuesContext.Provider value={updateValues}>
        <ArrayWidget
          {...defaultProps}
          value={EXAMPLE_VALUES}
          errors={{ all: [], items: [] }}
        />
      </UpdateValuesContext.Provider>
    </FormConfigProvider>,
  );

  const input = container.querySelector(
    '#items__description__3',
  ) as HTMLInputElement;

  await userEvent.clear(input);

  expect(updateValues).toHaveBeenCalled();
});

test('<ArrayWidget /> should render errors', async () => {
  const updateValues = vi.fn();

  render(
    <FormConfigProvider widgets={widgets}>
      <RevealErrorsContext.Provider value>
        <UpdateValuesContext.Provider value={updateValues}>
          <ArrayWidget
            {...defaultProps}
            value={[]}
            errors={{ all: ['not enough items'], items: [] }}
          />
        </UpdateValuesContext.Provider>
      </RevealErrorsContext.Provider>
    </FormConfigProvider>,
  );

  await screen.findByText('not enough items');
});
