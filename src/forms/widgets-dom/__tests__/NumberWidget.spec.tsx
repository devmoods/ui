import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { NumberWidget, type NumberWidgetProps } from '../NumberWidget';

const defaultProps: NumberWidgetProps = {
  onChange: () => {},
  errors: [],
  value: 0,
  id: 'money',
  name: 'money',
  path: 'money',
  schema: { type: 'number' },
  texts: {},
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

  render(<NumberWidget {...defaultProps} onChange={onChange} value={0} />);

  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox'), '{arrowup}');

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: 1,
    },
  });
});

test('<NumberWidget /> should call onChange with a number', async () => {
  const onChange = vi.fn();

  render(<NumberWidget {...defaultProps} onChange={onChange} value={2} />);

  await userEvent.type(screen.getByRole('textbox'), '{arrowdown}');

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: 1,
    },
  });
});

test('<NumberWidget /> should call onChange with a number', async () => {
  const onChange = vi.fn();

  render(<NumberWidget {...defaultProps} onChange={onChange} />);

  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await userEvent.paste('1300,50');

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
