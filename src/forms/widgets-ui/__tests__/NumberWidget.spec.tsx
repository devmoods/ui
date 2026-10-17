import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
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

test('passes a maximum of zero to the input', () => {
  render(
    <NumberWidget {...defaultProps} schema={{ type: 'number', maximum: 0 }} />,
  );
  expect(screen.getByRole('textbox')).toHaveAttribute('max', '0');
});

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

  // A comma is a decimal point.
  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'money',
      value: 1300.5,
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

function ControlledNumberWidget() {
  const [value, setValue] = useState<number | null>(null);
  return (
    <>
      <NumberWidget
        {...defaultProps}
        schema={{ type: 'number', minimum: -100 }}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <output data-testid="number-value">
        {value == null ? 'empty' : value}
      </output>
    </>
  );
}

test('preserves a negative number while typing and on blur', async () => {
  render(<ControlledNumberWidget />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');
  await user.type(input, '-');
  expect(input).toHaveValue('-');
  expect(screen.getByTestId('number-value')).toHaveTextContent('empty');
  await user.type(input, '12');
  expect(screen.getByTestId('number-value')).toHaveTextContent('-12');
  await user.tab();
  expect(input).toHaveValue('-12');
  expect(input).toBeValid();
  await user.clear(input);
  expect(screen.getByTestId('number-value')).toHaveTextContent('empty');
});

test('preserves the sign when pasting a negative number', async () => {
  render(<ControlledNumberWidget />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await user.paste(' -12');
  expect(screen.getByTestId('number-value')).toHaveTextContent('-12');
});

test('preserves a negative decimal starting with zero', async () => {
  render(<ControlledNumberWidget />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');
  await user.type(input, '-0.5');
  expect(screen.getByTestId('number-value')).toHaveTextContent('-0.5');
  await user.tab();
  expect(input).toHaveValue('-0.5');
});

test('updates negative values from props and clears an unfinished sign on blur', async () => {
  const { rerender } = render(<NumberWidget {...defaultProps} value={-12} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');
  await user.click(input);
  await user.tab();
  expect(input).toHaveValue('-12');
  rerender(<NumberWidget {...defaultProps} value={-24} />);
  expect(input).toHaveValue('-24');
  rerender(<NumberWidget {...defaultProps} value={null} />);
  expect(input).toHaveValue('');
  await user.type(input, '-');
  expect(input).toHaveValue('-');
  await user.tab();
  expect(input).toHaveValue('');
});
