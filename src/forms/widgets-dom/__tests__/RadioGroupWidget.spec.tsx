import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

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
  texts: {},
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

test('<RadioGroupWidget /> should show errors', async () => {
  const onChange = vi.fn();

  const { rerender } = render(
    <RadioGroupWidget
      {...defaultProps}
      onChange={onChange}
      value="One"
      errors={['test']}
      texts={{ 'errors.radiogroup.required': 'the field is required' }}
    />,
  );

  await userEvent.click(screen.getByLabelText('Two'));

  await userEvent.tab();

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'radio-group',
      value: 'two',
    },
  });

  await screen.findByText('the field is required');

  // Re-render without error messages
  rerender(
    <RadioGroupWidget
      {...defaultProps}
      onChange={onChange}
      value="One"
      errors={['test']}
    />,
  );

  await userEvent.click(screen.getByLabelText('Two'));
  await userEvent.tab();
});
