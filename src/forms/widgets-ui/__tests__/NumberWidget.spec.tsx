import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { vi } from 'vitest';

import { NumberWidget, type NumberWidgetProps } from '../NumberWidget';

const defaultProps: NumberWidgetProps = {
  onChange: () => {},
  errors: [],
  value: 0,
  id: 'money',
  name: 'money',
  path: 'money',
  schema: { type: 'number' },
};

test('<NumberWidget /> should call onChange with a number', async () => {
  const onChange = vi.fn();

  render(<NumberWidget {...defaultProps} onChange={onChange} />);

  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await userEvent.paste('1 23 4  5x');

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: 12345,
    },
  });
});

test('<NumberWidget /> should call onChange with a number', async () => {
  const onChange = vi.fn();

  render(<NumberWidget {...defaultProps} onChange={onChange} />);

  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await user.paste('1300,50');

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: 1300,
    },
  });
});

test('<NumberWidget /> should call onChange with null', async () => {
  const onChange = vi.fn();

  render(<NumberWidget {...defaultProps} onChange={onChange} value={null} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await userEvent.paste('xxx');

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: null,
    },
  });
});

test('<NumberWidget /> should render a suffix with aria-label', async () => {
  render(<NumberWidget {...defaultProps} suffix="NOK" />);
  await screen.findByText('NOK');
});
