import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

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
        inputmode="numeric"
        max="9007199254740991"
        min="0"
        pattern="[0-9]*"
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
