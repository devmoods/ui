import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { NumberInput, type NumberInputProps } from './NumberInput';

const defaultProps: NumberInputProps = {};

describe('<NumberInput />', () => {
  test('default', async () => {
    render(<NumberInput {...defaultProps} />);

    const element = await screen.findByRole('textbox');

    expect(element).toMatchInlineSnapshot(`
      <input
        aria-describedby=""
        aria-invalid="false"
        autocomplete="off"
        class="_input_650993"
        id="_r_0_"
        inputmode="decimal"
        max="9007199254740991"
        min="0"
        pattern="-?[0-9]*([.,][0-9]*)?"
        type="tel"
        value=""
      />
    `);
  });

  test.each([true, false])('onChange (disabled=%s)', async (disabled) => {
    const onChange = vi.fn();

    render(
      <NumberInput {...defaultProps} onChange={onChange} disabled={disabled} />,
    );

    const element = await screen.findByRole('textbox');
    await userEvent.type(element, 'hello');

    if (disabled) {
      expect(element).toHaveAttribute('disabled');
      expect(onChange).not.toHaveBeenCalled();
    } else {
      expect(element).not.toHaveAttribute('disabled');
      expect(onChange).toHaveBeenCalledTimes(5);
    }
  });

  test('ref prop', () => {
    const ref = createRef<HTMLInputElement>();

    render(<NumberInput {...defaultProps} ref={ref} />);

    expect(ref.current?.nodeName).toEqual('INPUT');
  });

  test('as={}', async () => {
    render(<NumberInput {...defaultProps} as="textarea" />);

    const element = screen.getByRole('textbox');
    expect(element.tagName).toEqual('TEXTAREA');
  });

  test.each([true, false])('multiline=%s', async (multiline) => {
    render(<NumberInput {...defaultProps} multiline={multiline} />);

    const element = await screen.findByRole('textbox');
    expect(element.tagName).toEqual(multiline ? 'TEXTAREA' : 'INPUT');
  });

  test('label={}', () => {
    render(<NumberInput {...defaultProps} label="Username" />);

    const element = screen.getByRole('textbox');
    const label = screen.getByText('Username');

    expect(label?.tagName).toEqual('LABEL');

    expect(label.getAttribute('for')).toEqual(element.id);
  });

  test('hint={}', () => {
    render(<NumberInput {...defaultProps} hint="A long one" />);

    const element = screen.getByRole('textbox');
    const hint = screen.getByText('A long one');

    expect(element.getAttribute('aria-describedby')).toContain(hint.id);
  });

  test('error={}', () => {
    render(<NumberInput {...defaultProps} error="Too long" />);

    const element = screen.getByRole('textbox');
    const error = screen.getByRole('alert');

    expect(element.getAttribute('aria-describedby')).toContain(error.id);
    expect(element).toHaveAttribute('aria-invalid', 'true');
  });

  test('startAdornment={}', () => {
    render(
      <NumberInput {...defaultProps} startAdornment={<span>Start</span>} />,
    );

    expect(screen.queryByText('Start')).toBeInTheDocument();
  });

  test('endAdornment={}', () => {
    render(<NumberInput {...defaultProps} endAdornment={<span>End</span>} />);

    expect(screen.queryByText('End')).toBeInTheDocument();
  });
});

test('controlled NumberInput preserves signed decimal input', async () => {
  function Controlled() {
    const [value, setValue] = useState('');
    return (
      <>
        <NumberInput
          min={-100}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <output data-testid="value">{value}</output>
      </>
    );
  }
  render(<Controlled />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');
  await user.type(input, '-0.5');
  expect(screen.getByTestId('value')).toHaveTextContent('-0.5');
  await user.tab();
  expect(input).toHaveValue('-0.5');
  expect(input).toBeValid();
});

test('NumberInput follows external negative values and resets', async () => {
  const { rerender } = render(<NumberInput value={-12} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');
  rerender(<NumberInput value={-24} />);
  expect(input).toHaveValue('-24');
  await user.click(input);
  await user.tab();
  expect(input).toHaveValue('-24');
  rerender(<NumberInput value={undefined} />);
  expect(input).toHaveValue('');
});

test('NumberInput preserves an explicit maximum of zero', () => {
  render(<NumberInput min={-100} max={0} />);
  expect(screen.getByRole('textbox')).toHaveAttribute('max', '0');
});

test('NumberInput reads a comma as a decimal point', async () => {
  const onChange = vi.fn();
  render(<NumberInput onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '1,5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: '1.5' }),
    }),
  );

  await user.tab();
  expect(input).toHaveValue('1.5');
});

test('NumberInput clamps to min and max when leaving the field', async () => {
  const onChange = vi.fn();
  render(<NumberInput min={1} max={10} onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '50');
  await user.tab();
  expect(input).toHaveValue('10');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: '10' }),
    }),
  );

  await user.clear(input);
  await user.type(input, '-3');
  await user.tab();
  expect(input).toHaveValue('1');
});

test('NumberInput without min still allows negative numbers', async () => {
  render(<NumberInput />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '-3');
  await user.tab();
  expect(input).toHaveValue('-3');
});

test('NumberInput empties the field on blur when it holds no number', async () => {
  const onBlur = vi.fn();
  render(<NumberInput onBlur={onBlur} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '-');
  await user.tab();

  expect(input).toHaveValue('');
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('NumberInput starts with defaultValue and lets the user change it', async () => {
  const consoleError = vi.spyOn(console, 'error');
  const onChange = vi.fn();
  render(<NumberInput defaultValue="1,5" onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  expect(input).toHaveValue('1,5');

  await user.click(input);
  await user.tab();
  expect(input).toHaveValue('1.5');

  await user.type(input, '2');
  expect(input).toHaveValue('1.52');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: '1.52' }),
    }),
  );
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

test('controlled NumberInput shows the value when the parent rejects a change', async () => {
  const onBlur = vi.fn();
  function Controlled() {
    const [value, setValue] = useState('10');
    return (
      <NumberInput
        value={value}
        onBlur={onBlur}
        onChange={(event) =>
          setValue(String(Math.min(10, +event.target.value)))
        }
      />
    );
  }
  render(<Controlled />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '5');
  expect(input).toHaveValue('10');

  await user.tab();
  expect(input).toHaveValue('10');
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('controlled NumberInput shows the value when the parent changes it', async () => {
  function Controlled() {
    const [value, setValue] = useState('');
    return (
      <NumberInput
        value={value}
        onChange={(event) =>
          setValue(
            event.target.value === ''
              ? ''
              : String(Math.round(+event.target.value)),
          )
        }
      />
    );
  }
  render(<Controlled />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '2.6');
  expect(input).toHaveValue('3');

  await user.clear(input);
  expect(input).toHaveValue('');
});

test('NumberInput with a fixed value and no onChange keeps the value', async () => {
  render(<NumberInput value={7} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '1');
  expect(input).toHaveValue('7');
});

test('controlled NumberInput shows 0 when the parent stores an empty field as 0', async () => {
  function Controlled() {
    const [value, setValue] = useState(5);
    return (
      <NumberInput
        min={-10}
        value={value}
        onChange={(event) => setValue(+event.target.value)}
      />
    );
  }
  render(<Controlled />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.clear(input);
  expect(input).toHaveValue('0');

  await user.type(input, '-', {
    initialSelectionStart: 0,
    initialSelectionEnd: 1,
  });
  expect(input).toHaveValue('0');
});
