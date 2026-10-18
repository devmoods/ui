import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import {
  RadioGroupWidget,
  type RadioGroupWidgetProps,
} from '../RadioGroupWidget';

const defaultProps: RadioGroupWidgetProps = {
  id: 'radio-group',
  name: 'radio-group',
  path: 'radio-group',
  onChange: () => {},
  errors: [],
  schema: {
    type: 'string',
    enum: ['one', 'two', 'three'],
    $enumNames: ['One', 'Two', 'Three'],
    title: 'Test',
    description: 'Choose a number',
  },
  value: 'one',
};

test('<RadioGroupWidget /> should update value', async () => {
  const onChange = vi.fn();

  render(
    <RadioGroupWidget {...defaultProps} onChange={onChange} value="One" />,
  );

  await userEvent.click(screen.getByLabelText('Two'));

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'radio-group',
      value: 'two',
    },
  });
});

test('<RadioGroupWidget /> should update value', async () => {
  const onChange = vi.fn();

  render(
    <RadioGroupWidget {...defaultProps} onChange={onChange} value={null} />,
  );

  await userEvent.click(screen.getByLabelText('Two'));

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'radio-group',
      value: 'two',
    },
  });
});

test('<RadioGroupWidget /> should show error', async () => {
  const onChange = vi.fn();

  render(
    <RadioGroupWidget
      {...defaultProps}
      onChange={onChange}
      errors={['requiredfoobarbaz']}
      texts={{ 'errors.radiogroup.required': 'Select an element' }}
    />,
  );

  const user = userEvent.setup();
  await user.tab();
  await user.tab();

  await screen.findByText('Select an element');
});

test('<RadioGroupWidget /> marks the options as invalid without texts', async () => {
  render(
    <RadioGroupWidget
      {...defaultProps}
      errors={['requiredfoobarbaz']}
      texts={undefined}
    />,
  );

  const user = userEvent.setup();
  await user.tab();
  await user.tab();

  const radios = screen.getAllByRole('radio');
  expect(radios).toHaveLength(3);
  radios.forEach((radio) =>
    expect(radio).toHaveAttribute('aria-invalid', 'true'),
  );
});
