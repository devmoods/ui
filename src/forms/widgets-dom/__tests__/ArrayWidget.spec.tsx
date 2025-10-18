import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { RevealErrorsContext, UpdateValuesContext } from '../..';
import { renderWithFormConfig } from '../../__tests__/test-utils';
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
    title: 'Item',
    description: 'A list of items',
    items: {
      type: 'object',
      properties: {
        description: { type: 'string', title: 'Description' },
      },
    },
  },
  texts: {},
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
  const { container } = renderWithFormConfig(
    <UpdateValuesContext.Provider value={updateValues}>
      <ArrayWidget {...defaultProps} value={EXAMPLE_VALUES} />
    </UpdateValuesContext.Provider>,
  );

  expect(container.querySelector('#items__description__1')).toHaveValue(
    'A bag from Samsonite',
  );

  expect(container.querySelector('#items__description__3')).toHaveValue(
    'Ray-Ban Wayfarer',
  );
});

test('<ArrayWidget /> should call onChange with an array of items', () => {
  const updateValues = vi.fn();
  const { container } = renderWithFormConfig(
    <UpdateValuesContext.Provider value={updateValues}>
      <ArrayWidget {...defaultProps} value={EXAMPLE_VALUES} />
    </UpdateValuesContext.Provider>,
  );

  const input = container.querySelector(
    '#items__description__3',
  ) as HTMLInputElement;

  userEvent.clear(input);

  expect(updateValues).toHaveBeenCalled();
});

test('<ArrayWidget /> should render errors', async () => {
  const updateValues = vi.fn();

  renderWithFormConfig(
    <RevealErrorsContext.Provider value>
      <UpdateValuesContext.Provider value={updateValues}>
        <ArrayWidget
          {...defaultProps}
          value={[]}
          errors={{ all: ['not enough items'], items: [] }}
        />
      </UpdateValuesContext.Provider>
    </RevealErrorsContext.Provider>,
  );

  await screen.findByText('not enough items');
});
