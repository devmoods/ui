import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  type ChangeEventHandler,
  type ComponentProps,
  createRef,
  useState,
} from 'react';

import { Input, useInputState } from './Input';
import { LocaleProvider } from './LocaleProvider';
import {
  NumberInput,
  type NumberInputChangeEvent,
  type NumberInputProps,
} from './NumberInput';
import { numberStyleFor } from './numberStyle';

const defaultProps: NumberInputProps = {};

// The value that the last `onChange` gave.
const lastValue = (onChange: ReturnType<typeof vi.fn>) =>
  onChange.mock.lastCall?.[0].target.value;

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
        inputmode="text"
        max="9007199254740991"
        min="0"
        pattern="[\\-\\u2212]?[0-9\\s]*([.,][0-9]*)?"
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
    render(<NumberInput as="textarea" />);

    const element = screen.getByRole('textbox');

    expect(element.tagName).toEqual('TEXTAREA');
  });

  test.each([true, false])('multiline=%s', async (multiline) => {
    render(<NumberInput multiline={multiline} />);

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

test('NumberInput shows an empty field for NaN', async () => {
  const onChange = vi.fn();
  render(<NumberInput value={NaN} onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  expect(input).toHaveValue('');

  await user.type(input, '-');

  expect(input).toHaveValue('-');
  expect(lastValue(onChange)).toBe('');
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

// onChange gets what its type says: the number, and the field itself for
// validation (#309).
test('NumberInput gives onChange the number and the field', async () => {
  const ref = createRef<HTMLInputElement>();
  const seen: Array<{
    value: string;
    name: string;
    sameField: boolean;
    valid: boolean;
  }> = [];
  const onChange = (event: NumberInputChangeEvent) => {
    seen.push({
      value: event.currentTarget.value,
      name: event.target.name,
      sameField: event.field === ref.current,
      valid: event.field.checkValidity(),
    });
  };
  render(
    <form aria-label="Invoice">
      <NumberInput
        ref={ref}
        label="Amount"
        name="amount"
        locale="nb-NO"
        max={10}
        onChange={onChange}
      />
    </form>,
  );
  const user = userEvent.setup();
  const input = screen.getByLabelText('Amount');

  await user.type(input, '1,5');

  expect(seen).toEqual([
    { value: '1', name: 'amount', sameField: true, valid: true },
    // `1,` is still being typed, so it is 1.
    { value: '1', name: 'amount', sameField: true, valid: true },
    { value: '1.5', name: 'amount', sameField: true, valid: true },
  ]);

  const form = screen.getByRole('form', { name: 'Invoice' });

  expect(new FormData(form as HTMLFormElement).get('amount')).toBe('1.5');

  // Clamping when leaving the field gives the same kind of event.
  await user.clear(input);
  await user.type(input, '50');
  await user.tab();

  expect(seen.at(-1)).toEqual({
    value: '10',
    name: 'amount',
    sameField: true,
    valid: true,
  });
  expect(input).toHaveValue('10');
});

test('NumberInput takes no handler typed for DOM events', () => {
  const validate: ChangeEventHandler<HTMLInputElement> = (event) => {
    event.currentTarget.checkValidity();
  };
  // A DOM event handler can call methods that onChange does not give.
  // @ts-expect-error -- the event is a NumberInputChangeEvent
  const element = <NumberInput onChange={validate} />;

  expect(element).toBeTruthy();

  // One handler for Input and NumberInput takes what both give.
  const shared = (event: { currentTarget: { value: string } }) =>
    event.currentTarget.value;
  render(
    <>
      <Input aria-label="Customer" onChange={shared} />
      <NumberInput aria-label="Amount" onChange={shared} />
    </>,
  );
});

test('NumberInput with multiline gives onChange the textarea', async () => {
  const onChange = vi.fn<(event: NumberInputChangeEvent) => void>();
  render(<NumberInput aria-label="Amount" multiline onChange={onChange} />);
  const user = userEvent.setup();

  await user.type(screen.getByRole('textbox'), '7');

  expect(onChange.mock.lastCall?.[0].field).toBeInstanceOf(HTMLTextAreaElement);
  expect(lastValue(onChange)).toBe('7');
});

test('NumberInput types the ref, events and field after what it renders', () => {
  const inputRef = createRef<HTMLInputElement>();
  const textareaRef = createRef<HTMLTextAreaElement>();
  const elements = [
    <NumberInput
      key="input"
      ref={inputRef}
      onBlur={(event) => event.currentTarget.stepUp()}
      onChange={(event) => event.field.setSelectionRange(0, 1)}
    />,
    <NumberInput
      key="multiline"
      multiline
      ref={textareaRef}
      onChange={(event) => event.field.rows}
    />,
    <NumberInput
      key="textarea"
      as="textarea"
      ref={textareaRef}
      onChange={(event) => event.field.rows}
    />,
    // A textarea has no input methods.
    // @ts-expect-error -- the ref is for a textarea
    <NumberInput key="multiline-ref" multiline ref={inputRef} />,
    <NumberInput
      key="multiline-blur"
      multiline
      // @ts-expect-error -- a textarea has no stepUp
      onBlur={(event) => event.currentTarget.stepUp()}
    />,
    // Only text fields.
    // @ts-expect-error -- not a select
    <NumberInput key="select" as="select" />,
  ];

  expect(elements).toHaveLength(6);
});

test('NumberInput with a multiline known when the app runs takes what both fields take', () => {
  const fieldRef = createRef<HTMLInputElement | HTMLTextAreaElement>();
  const settings: { multiline: boolean; min: number } = {
    multiline: true,
    min: 0,
  };
  const elements = [
    <NumberInput
      key="either"
      multiline={settings.multiline}
      ref={fieldRef}
      max={9}
      onBlur={(event) => event.currentTarget.checkValidity()}
      onChange={(event) => event.field.setSelectionRange(0, 1)}
    />,
    <NumberInput key="settings" {...settings} />,
    <NumberInput
      key="either-blur"
      multiline={settings.multiline}
      // @ts-expect-error -- the field may be a textarea, without stepUp
      onBlur={(event) => event.currentTarget.stepUp()}
    />,
    <NumberInput
      key="either-change"
      multiline={settings.multiline}
      // @ts-expect-error -- the field may be an input, without rows
      onChange={(event) => event.field.rows}
    />,
  ];

  expect(elements).toHaveLength(4);
});

test('NumberInput with multiline clamps to min and max', async () => {
  const onChange = vi.fn<(event: NumberInputChangeEvent) => void>();
  render(
    <NumberInput
      aria-label="Amount"
      multiline
      min={1}
      max={9}
      onChange={onChange}
    />,
  );
  const user = userEvent.setup();
  const textarea = screen.getByRole('textbox');

  await user.type(textarea, '12');
  await user.tab();

  expect(lastValue(onChange)).toBe('9');
  expect(onChange.mock.lastCall?.[0].field).toBe(textarea);
  expect(textarea).toHaveValue('9');
});

// Validation in onChange sees the clamped text, on blur and on Enter
// (#309).
test.each(['{Tab}', '{Enter}'])(
  'NumberInput shows the clamped text before onChange (%s)',
  async (key) => {
    const seen: Array<{ value: string; valid: boolean; data: unknown }> = [];
    const submitted: unknown[] = [];
    render(
      <form
        aria-label="Order"
        onSubmit={(event) => {
          event.preventDefault();
          submitted.push(new FormData(event.currentTarget).get('amount'));
        }}
      >
        <NumberInput
          aria-label="Amount"
          name="amount"
          max={9}
          pattern="[0-9]"
          onChange={(event) =>
            seen.push({
              value: event.target.value,
              valid: event.field.checkValidity(),
              data: new FormData(event.field.form!).get('amount'),
            })
          }
        />
      </form>,
    );
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, `12${key}`);

    expect(seen.at(-1)).toEqual({ value: '9', valid: true, data: '9' });
    expect(input).toHaveValue('9');
    expect(input).toBeValid();
    expect(submitted).toEqual(key === '{Enter}' ? ['9'] : []);
  },
);

test('controlled NumberInput shows the parent value when the parent does not take the clamped number', async () => {
  const onChange = vi.fn();
  render(<NumberInput value="12" max={9} onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  // The second time, the typed text is already the clamped text.
  for (const time of [1, 2]) {
    await user.click(input);
    await user.tab();

    expect(onChange).toHaveBeenCalledTimes(time);
    expect(lastValue(onChange)).toBe('9');
    expect(input).toHaveValue('12');
  }
});

test('NumberInput leaves a read-only field as it is when leaving it', async () => {
  const onChange = vi.fn();
  const onBlur = vi.fn();
  render(
    <NumberInput
      min={1}
      max={10}
      defaultValue="50"
      readOnly
      onChange={onChange}
      onBlur={onBlur}
    />,
  );
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.click(input);
  await user.tab();

  expect(input).toHaveValue('50');
  expect(onChange).not.toHaveBeenCalled();
  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('NumberInput leaves a field as it is when it is disabled while in focus', async () => {
  const onChange = vi.fn();
  const { rerender } = render(<NumberInput max={10} onChange={onChange} />);
  const user = userEvent.setup();
  const input = screen.getByRole('textbox');

  await user.type(input, '-');
  rerender(<NumberInput max={10} onChange={onChange} disabled />);
  // A browser moves focus away from a field that turns disabled.
  fireEvent.blur(input);

  expect(input).toHaveValue('-');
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

describe('NumberInput with a locale', () => {
  test.each([
    ['en-US', '1,234.5', '1234.5'],
    ['de', '1.234,5', '1234,5'],
    ['nb', '1 234,5', '1234,5'],
    ['nb', '1\u00a0234,5', '1234,5'],
    ['nb', '\u22121 234,5', '-1234,5'],
    ['en-US', '1,234.', '1234'],
    // Groups of two before the last three, as in India.
    ['en-IN', '12,34,567.5', '1234567.5'],
    ['hi-IN', '1,23,456', '123456'],
    // Also groups of three, as in English text from elsewhere.
    ['en-IN', '1,234,567', '1234567'],
  ])('%s reads %j', async (locale, typed, afterBlur) => {
    const onChange = vi.fn();
    render(<NumberInput locale={locale} onChange={onChange} />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, typed);

    expect(lastValue(onChange)).toBe(
      afterBlur.startsWith('-') ? '-1234.5' : afterBlur.replace(',', '.'),
    );
    expect(input).toBeValid();

    // Written back with the locale's decimal mark, without groups.
    await user.tab();

    expect(input).toHaveValue(afterBlur);
  });

  test('keeps 1,5 in nb after blur', async () => {
    const onChange = vi.fn();
    render(<NumberInput locale="nb" onChange={onChange} />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1,5');

    expect(lastValue(onChange)).toBe('1.5');

    await user.tab();

    expect(input).toHaveValue('1,5');
  });

  test('reads 1.5 from an API in nb, and German 1.500 as 1500', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <NumberInput locale="nb" onChange={onChange} />,
    );
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1.5');

    expect(lastValue(onChange)).toBe('1.5');

    rerender(<NumberInput locale="de" onChange={onChange} />);
    await user.clear(input);
    await user.type(input, '1.500');

    expect(lastValue(onChange)).toBe('1500');
  });

  test.each([
    ['en-US', '1,2,3'],
    ['en-US', '1.234.5'],
    ['en-US', '1,23'],
    ['en-US', '12,34,567'],
    ['en-IN', '1,23'],
    ['en-IN', '123,45,678'],
    ['de', '1,2,3'],
    ['nb', '1,2,3'],
    ['nb', '1e999'],
    ['nb', '1,,'],
    ['nb', '1,5,'],
    ['nb', '1.5,'],
    ['en-US', '1.5.'],
    ['en-US', '1,234.5.'],
    [undefined, '1,234.5'],
    [undefined, '1.234,5'],
    [undefined, '1.2.3'],
    // Other characters than digits, marks, spaces and a leading minus.
    [undefined, '1e5'],
    [undefined, '10-20'],
    [undefined, '12:30'],
    [undefined, '5 kg'],
    [undefined, '+5'],
    [undefined, '5-'],
  ])('%s gives an empty value for %j', async (locale, typed) => {
    const onChange = vi.fn();
    render(<NumberInput locale={locale} onChange={onChange} />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, typed);

    expect(input).toHaveValue(typed);
    expect(lastValue(onChange)).toBe('');

    // The text is kept on blur, so the user can fix it, and is marked.
    await user.tab();

    expect(input).toHaveValue(typed);
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  test('marks 1e999 in nb, which matches the pattern', async () => {
    render(<NumberInput locale="nb" />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1e999');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
    // So `pattern` alone does not catch it.
    expect((input as HTMLInputElement).checkValidity()).toBe(true);
  });

  test.each([
    ['-1 234,5', '-1234.5'],
    ['\u22121\u00a0234', '-1234'],
    ['1\u2009234.5', '1234.5'],
    [' 12 ', '12'],
    ['.5', '0.5'],
    ['5.', '5'],
  ])('without a locale reads %j as %s', async (typed, expected) => {
    const onChange = vi.fn();
    render(<NumberInput onChange={onChange} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('textbox'));
    await user.paste(typed);

    expect(lastValue(onChange)).toBe(expected);
  });

  test.each([undefined, 'nb', 'de'])(
    'reads a long invalid paste at once with locale %s',
    async (locale) => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(<NumberInput locale={locale} onChange={onChange} />);
      const typed = `${'1'.repeat(locale ? 32_000 : 100_000)}x`;
      const field = screen.getByRole('textbox');
      await user.click(field);

      const start = performance.now();
      await user.paste(typed);

      expect(lastValue(onChange)).toBe('');
      expect(field).toBeInvalid();
      expect(performance.now() - start).toBeLessThan(1000);
    },
  );

  test.each(['', '-'])(
    'keeps overflow text starting with "%s" for correction without a locale',
    async (sign) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <form>
          <NumberInput name="amount" onChange={onChange} />
        </form>,
      );
      const field = screen.getByRole<HTMLInputElement>('textbox');
      const text = sign + '9'.repeat(309);

      await user.click(field);
      await user.paste(text);
      await user.tab();

      expect(lastValue(onChange)).toBe('');
      expect(new FormData(field.form!).get('amount')).toBe('');
      expect(field).toHaveValue(text);
      expect(field).toHaveAttribute('aria-invalid', 'true');
    },
  );

  test('keeps text in another style on blur and marks it invalid', async () => {
    const onChange = vi.fn();
    render(<NumberInput locale="en-US" onChange={onChange} />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1,5');
    await user.tab();

    expect(input).toHaveValue('1,5');
    expect(input).toBeInvalid();
    expect(lastValue(onChange)).toBe('');
  });

  test('a controlled field with kept text is cleared with a new key', async () => {
    function Controlled() {
      const [value, setValue] = useState('');
      const [key, setKey] = useState(0);
      return (
        <>
          <NumberInput
            key={key}
            locale="en-US"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <output data-testid="value">{value}</output>
          <button
            type="button"
            onClick={() => {
              setValue('');
              setKey((current) => current + 1);
            }}
          >
            Clear
          </button>
        </>
      );
    }
    render(<Controlled />);
    const user = userEvent.setup();

    await user.type(screen.getByRole('textbox'), '1,5');
    await user.tab();

    expect(screen.getByRole('textbox')).toHaveValue('1,5');
    expect(screen.getByTestId('value')).toHaveTextContent('');

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.getByRole('textbox')).toBeValid();
  });

  test('reads numbers without groups in a locale with no group mark', async () => {
    // No real locale leaves out the group mark, so `Intl` is mocked here.
    const numberFormat = vi
      .spyOn(Intl, 'NumberFormat')
      .mockImplementation(function () {
        return {
          formatToParts: () => [
            { type: 'integer', value: '12345' },
            { type: 'decimal', value: ',' },
            { type: 'fraction', value: '6' },
          ],
        } as unknown as Intl.NumberFormat;
      });
    try {
      const onChange = vi.fn();
      render(<NumberInput locale="zu" onChange={onChange} />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, '12345,6');

      expect(lastValue(onChange)).toBe('12345.6');
      expect(input).toBeValid();

      await user.clear(input);
      await user.type(input, '12 345,6');

      expect(lastValue(onChange)).toBe('');
      expect(input).toBeInvalid();
    } finally {
      numberFormat.mockRestore();
    }
  });

  // `1e999` is left out: the pattern can not tell that it is too large.
  const texts = [
    ...['1', '1,5', '1.5', '1,234.5', '1.234,5', '1 234,5', '1\u00a0234,5'],
    ...['1,2,3', '1.234.5', '12 3456', '1 2', ',5', '.5', '1,', '1.', ','],
    ...['1,5,', '1.5,', '1 234,', '1 234.', '1,234.', '1.234,', '1,,'],
    ...['-1,5', '+1,5', '\u22121 234,5', '1e3', '1,5e3', ' 12 ', 'abc', '1a'],
  ];

  test.each(['nb', 'de', 'en-US', 'fr', 'de-CH'])(
    '%s pattern matches the text the field reads',
    async (locale) => {
      const onChange = vi.fn();
      render(<NumberInput locale={locale} onChange={onChange} />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');
      const pattern = new RegExp(`^(?:${input.getAttribute('pattern')})$`, 'v');

      for (const text of texts) {
        await user.clear(input);
        await user.type(input, text);

        expect([text, pattern.test(text)]).toEqual([
          text,
          lastValue(onChange) !== '',
        ]);
      }
    },
  );

  test('takes the locale from LocaleProvider', async () => {
    const onChange = vi.fn();
    render(
      <LocaleProvider locale="nb-NO">
        <NumberInput onChange={onChange} />
      </LocaleProvider>,
    );
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1 234,5');

    expect(lastValue(onChange)).toBe('1234.5');

    await user.tab();

    expect(input).toHaveValue('1234,5');
  });

  test('shows the value from the parent with the decimal mark of the locale', () => {
    const { rerender } = render(<NumberInput locale="nb" value={1.5} />);
    const input = screen.getByRole('textbox');

    expect(input).toHaveValue('1,5');

    rerender(<NumberInput locale="nb" value="2.5" />);

    expect(input).toHaveValue('2,5');

    rerender(<NumberInput locale="de" value="1234.5" />);

    expect(input).toHaveValue('1234,5');

    rerender(<NumberInput locale="nb" value="3,5" />);

    expect(input).toHaveValue('3,5');
  });

  test('starts with defaultValue in the locale', () => {
    render(<NumberInput locale="nb" defaultValue={0.25} />);

    expect(screen.getByRole('textbox')).toHaveValue('0,25');
  });

  test('keeps the typed text when the parent echoes the number', async () => {
    function Controlled() {
      const [value, setValue] = useState('');
      return (
        <NumberInput
          locale="de"
          min={-10000}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      );
    }
    render(<Controlled />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '-0,');

    expect(input).toHaveValue('-0,');

    await user.clear(input);
    await user.type(input, '1.234,5');

    expect(input).toHaveValue('1.234,5');

    await user.tab();

    expect(input).toHaveValue('1234,5');
  });

  test('writes the typed number in a new locale', async () => {
    const { rerender } = render(<NumberInput locale="nb" />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '1 234,5');
    rerender(<NumberInput locale="en-US" />);

    expect(input).toHaveValue('1234.5');

    await user.clear(input);
    await user.type(input, 'abc');
    rerender(<NumberInput locale="nb" />);

    expect(input).toHaveValue('abc');
  });

  test.each([
    [undefined, ['1,5', '-1.5', '1 234,5', '\u22123'], ['1,234.5', 'abc']],
    ['nb', ['1 234,5', '1.5', '-1,5', '1e3'], ['1,234.5', '12 3456', 'abc']],
    ['de', ['1.234,5', '+1,5'], ['1,234.5', '1.5']],
    ['en-US', ['1,234.5', '.5'], ['1,5', '1,2,3', '1,5.0.0', 'abc']],
    ['en-IN', ['12,34,567.5', '1,234,567'], ['1,23', '123,45,678']],
  ])('%s pattern', (locale, valid, invalid) => {
    render(<NumberInput locale={locale} />);
    const pattern = screen.getByRole('textbox').getAttribute('pattern')!;
    // Browsers read `pattern` with the `v` flag.
    const regex = new RegExp(`^(?:${pattern})$`, 'v');

    for (const text of valid) {
      expect(regex.test(text)).toBe(true);
    }
    for (const text of invalid) {
      expect(regex.test(text)).toBe(false);
    }
  });
});

test('NumberInput works with useInputState', async () => {
  const user = userEvent.setup();
  function Example() {
    return <NumberInput aria-label="Amount" {...useInputState('')} />;
  }
  render(<Example />);

  await user.type(screen.getByRole('textbox'), '12');

  expect(screen.getByRole('textbox')).toHaveValue('12');
});

test('NumberInput goes back to defaultValue on a form reset', async () => {
  const user = userEvent.setup();
  const ref = createRef<HTMLInputElement>();
  render(
    <form>
      <NumberInput aria-label="Amount" defaultValue="5" ref={ref} />
      <button type="reset">Reset</button>
    </form>,
  );
  const input = screen.getByRole('textbox', { name: 'Amount' });

  expect(ref.current).toBe(input);

  await user.clear(input);
  await user.type(input, '12');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(input).toHaveValue('5'));
  // The field still works after the reset.
  await user.type(input, '0');

  expect(input).toHaveValue('50');
});

test('NumberInput sees the old text typed again after a form reset', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <form data-testid="form">
      <NumberInput aria-label="Amount" defaultValue="5" onChange={onChange} />
    </form>,
  );
  const input = screen.getByRole('textbox', { name: 'Amount' });
  await user.type(input, '1');

  expect(input).toHaveValue('51');

  act(() => screen.getByTestId<HTMLFormElement>('form').reset());

  expect(input).toHaveValue('5');

  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  onChange.mockClear();
  fireEvent.change(input, { target: { value: '51' } });

  expect(lastValue(onChange)).toBe('51');
});

test('NumberInput keeps its text when a form reset is stopped', async () => {
  const { rerender } = render(
    <form data-testid="form" onReset={(e) => e.preventDefault()}>
      <NumberInput aria-label="Amount" />
    </form>,
  );
  // The user has not changed the field, so it shows its default text.
  rerender(
    <form data-testid="form" onReset={(e) => e.preventDefault()}>
      <NumberInput aria-label="Amount" defaultValue="7" />
    </form>,
  );
  const input = screen.getByRole('textbox', { name: 'Amount' });

  expect(input).toHaveValue('');

  act(() => screen.getByTestId<HTMLFormElement>('form').reset());
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

  expect(input).toHaveValue('');
});

// The decimal keypad on iPhones has no minus key.
test.each([
  ['no min', 'text', {}],
  ['a min below 0', 'text', { min: -5 }],
  ['min 0', 'decimal', { min: 0 }],
  ['a min above 0', 'decimal', { min: '1' }],
])('<NumberInput /> with %s has inputmode %s', (_, inputMode, props) => {
  render(<NumberInput aria-label="Amount" {...props} />);

  expect(screen.getByLabelText('Amount')).toHaveAttribute(
    'inputmode',
    inputMode,
  );
});

describe('<NumberInput /> in a form', () => {
  const sent = vi.fn();
  function Order(props: ComponentProps<typeof NumberInput>) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sent(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <NumberInput aria-label="Amount" name="amount" {...props} />
        <button type="submit">Send</button>
      </form>
    );
  }

  beforeEach(() => sent.mockReset());

  test.each([
    [undefined, '50', '10', '10'],
    ['nb', '0,5', '1', '1'],
    ['nb', '2,50', '2,5', '2.5'],
    [undefined, '-', '', ''],
  ])(
    '%s: Enter fixes %j before the form is sent',
    async (locale, typed, shown, number) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Order locale={locale} min={1} max={10} onChange={onChange} />);

      await user.type(screen.getByRole('textbox'), `${typed}{Enter}`);

      expect(sent).toHaveBeenLastCalledWith({ amount: number });
      expect(screen.getByRole('textbox')).toHaveValue(shown);
      expect(lastValue(onChange)).toBe(number);
    },
  );

  test.each([{ isComposing: true }, { keyCode: 229 }])(
    'Enter of an input method does not fix the number: %o',
    async (composing) => {
      const user = userEvent.setup();
      render(<Order min={1} max={10} />);
      const input = screen.getByRole('textbox');
      await user.type(input, '50');

      fireEvent.keyDown(input, { key: 'Enter', ...composing });

      expect(input).toHaveValue('50');
    },
  );

  // JavaScript writes such numbers as 1e-7, which the field does not take.
  test.each([
    [undefined, {}, '0.0000001', '0.0000001'],
    ['nb', {}, '0,0000001', '0,0000001'],
    [undefined, { min: 0.0000001 }, '0', '0.0000001'],
    [
      undefined,
      { max: 1e21 },
      '5000000000000000000000',
      '1000000000000000000000',
    ],
  ])(
    '%s %o: Enter sends %j as %j, without an exponent',
    async (locale, limits, typed, shown) => {
      const user = userEvent.setup();
      render(<Order locale={locale} {...limits} />);
      const input = screen.getByRole('textbox');

      await user.type(input, `${typed}{Enter}`);

      expect(input).toHaveValue(shown);
      expect(input).toBeValid();
      expect(sent).toHaveBeenLastCalledWith({
        amount: shown.replace(',', '.'),
      });
    },
  );

  test('a prevented Enter, or a read-only field, is left alone', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <Order
        min={1}
        max={10}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />,
    );
    await user.type(screen.getByRole('textbox'), '50{Enter}');

    expect(screen.getByRole('textbox')).toHaveValue('50');

    rerender(<Order min={1} max={10} readOnly value="50" />);
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('{Enter}');

    expect(sent).toHaveBeenLastCalledWith({ amount: '50' });
  });
});

describe('NumberInput with text that is not a number', () => {
  // The wrapper Input draws the error style on.
  const wrapperOf = (input: HTMLElement) => input.closest('[data-error]');

  function Controlled(props: Partial<NumberInputProps>) {
    const [value, setValue] = useState('');
    return (
      <form noValidate>
        <NumberInput
          label="Amount"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          {...props}
        />
        <output data-testid="value">{value}</output>
      </form>
    );
  }

  test.each([
    [undefined, '5x', '{Tab}'],
    [undefined, '1,234.5', '{Enter}'],
    ['en-US', '1,5', '{Tab}'],
  ])(
    'in %s, %s is marked invalid after %s and kept',
    async (locale, typed, key) => {
      render(<Controlled locale={locale} />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, typed);

      // Not while the user is still typing.
      expect(input).toHaveAttribute('aria-invalid', 'false');

      await user.keyboard(key);

      expect(input).toHaveValue(typed);
      expect(screen.getByTestId('value')).toHaveTextContent('');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(wrapperOf(input)).toHaveAttribute('data-error', 'true');

      // Fixing the text removes the mark at once.
      await user.clear(input);
      await user.type(input, '5');

      expect(input).toHaveAttribute('aria-invalid', 'false');
      expect(wrapperOf(input)).toHaveAttribute('data-error', 'false');
      expect(screen.getByTestId('value')).toHaveTextContent('5');
    },
  );

  test.each([
    ['en-US', ['1', ',', '2', '3', '4']],
    ['nb', ['1', '2', ' ', '3', '4', '5']],
    [undefined, ['1', 'x']],
  ])(
    'in %s, half-typed text is not marked after a blur with a number',
    async (locale, keys) => {
      render(<Controlled locale={locale} />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, '5');
      await user.tab();
      await user.clear(input);
      for (const key of keys) {
        await user.keyboard(key);

        expect(input).toHaveAttribute('aria-invalid', 'false');
      }
    },
  );

  test('fixed text is not marked again before the next blur', async () => {
    render(<Controlled />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');

    await user.type(input, '{Backspace}');

    expect(input).toHaveAttribute('aria-invalid', 'false');

    await user.type(input, 'x');

    expect(input).toHaveAttribute('aria-invalid', 'false');

    await user.keyboard('{Enter}');

    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  test('a number or partial input is not marked invalid', async () => {
    render(<Controlled />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '5');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'false');

    await user.clear(input);
    await user.type(input, '-');
    await user.tab();

    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  test('an aria-invalid from the app does not hide it, and error wins', async () => {
    const { rerender } = render(<Controlled aria-invalid={false} />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');

    rerender(<Controlled error="Write a number" />);

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Write a number');
    expect(input).toHaveAccessibleDescription('Write a number');
  });

  test('a textarea, which has no pattern, is marked invalid too', async () => {
    render(<NumberInput label="Amount" multiline />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveValue('5x');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  test('a form reset removes the mark', async () => {
    render(
      <form noValidate>
        <NumberInput label="Amount" defaultValue="5" />
        <button type="reset">Reset</button>
      </form>,
    );
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.clear(input);
    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(input).toHaveValue('5');
    expect(input).toHaveAttribute('aria-invalid', 'false');

    // Typing it again is not marked before the user leaves the field.
    await user.clear(input);
    await user.type(input, '5x');

    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  test('a read-only field is not marked', async () => {
    render(<NumberInput label="Amount" defaultValue="5x" readOnly />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.click(input);
    await user.tab();

    expect(input).toHaveValue('5x');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  test.each(['disabled', 'readOnly'] as const)(
    'a marked field made %s is not marked while it is',
    async (mode) => {
      const { rerender } = render(<NumberInput label="Amount" />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, '5x');
      await user.tab();

      expect(input).toHaveAttribute('aria-invalid', 'true');

      rerender(<NumberInput label="Amount" {...{ [mode]: true }} />);

      expect(input).toHaveValue('5x');
      expect(input).toHaveAttribute('aria-invalid', 'false');
      expect(wrapperOf(input)).toHaveAttribute('data-error', 'false');

      // An error from the app is still shown.
      rerender(
        <NumberInput
          label="Amount"
          error="Write a number"
          {...{ [mode]: true }}
        />,
      );

      expect(input).toHaveAttribute('aria-invalid', 'true');

      rerender(<NumberInput label="Amount" />);

      expect(input).toHaveValue('5x');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    },
  );

  test('a form reset of a controlled field removes the mark', async () => {
    function ControlledReset() {
      const [value, setValue] = useState('7');
      return (
        <form noValidate onReset={() => setValue('7')}>
          <NumberInput
            label="Amount"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <button type="reset">Reset</button>
        </form>
      );
    }
    render(<ControlledReset />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');

    await user.clear(input);
    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(input).toHaveValue('7'));
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'false'));

    // Not marked again before the user leaves the field.
    await user.type(input, 'x');

    expect(input).toHaveValue('7x');
    expect(input).toHaveAttribute('aria-invalid', 'false');

    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  test.each([
    ['sets the value again', true],
    ['ignores the reset', false],
  ])(
    'a form reset shows the value of a controlled field when the parent %s',
    async (_, handlesReset) => {
      function ControlledReset() {
        const [value, setValue] = useState('');
        return (
          <form
            noValidate
            onReset={handlesReset ? () => setValue('') : undefined}
          >
            <NumberInput
              label="Amount"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <button type="reset">Reset</button>
          </form>
        );
      }
      render(<ControlledReset />);
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, '5x');
      await user.tab();

      expect(input).toHaveAttribute('aria-invalid', 'true');

      // The value stays `''`, so only the reset can remove the kept text.
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await waitFor(() => expect(input).toHaveValue(''));

      expect(input).toHaveAttribute('aria-invalid', 'false');

      // The field still takes new text.
      await user.type(input, '5');

      expect(input).toHaveValue('5');
    },
  );

  test('a form read right after a reset of a controlled field gets its value', async () => {
    function ControlledForm() {
      const [value, setValue] = useState('');
      return (
        <form noValidate aria-label="Form">
          <NumberInput
            label="Amount"
            name="amount"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </form>
      );
    }
    render(<ControlledForm />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');
    const form = screen.getByRole('form') as HTMLFormElement;

    await user.type(input, '5x');
    await user.tab();

    act(() => form.reset());

    expect(new FormData(form).get('amount')).toBe('');

    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'false'));

    expect(input).toHaveValue('');
  });

  test('a form reset writes a small number from onChange in plain digits', async () => {
    function ControlledForm() {
      const [value, setValue] = useState('');
      return (
        <form noValidate aria-label="Form">
          <NumberInput
            label="Amount"
            name="amount"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <output data-testid="value">{value}</output>
        </form>
      );
    }
    render(<ControlledForm />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox') as HTMLInputElement;
    const form = screen.getByRole('form') as HTMLFormElement;

    await user.type(input, '0.0000001');
    await user.tab();

    expect(screen.getByTestId('value')).toHaveTextContent('1e-7');

    act(() => form.reset());

    expect(new FormData(form).get('amount')).toBe('0.0000001');

    await waitFor(() => expect(input).toHaveValue('0.0000001'));

    await user.click(input);
    await user.tab();

    expect(input).toHaveValue('0.0000001');
    expect(input.checkValidity()).toBe(true);
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  test.each([
    [undefined, '1e-7', '0.0000001'],
    ['nb', '1.5e-7', '0,00000015'],
    [undefined, '2E3', '2000'],
    [undefined, '1e999', '1e999'],
  ])('in %s, shows a value of %j as %j', (locale, value, shown) => {
    render(<NumberInput locale={locale} value={value} onChange={() => {}} />);

    expect(screen.getByRole('textbox')).toHaveValue(shown);
  });

  test('a stopped second reset keeps the first one', async () => {
    function ControlledForm({ label }: { label: string }) {
      const [value, setValue] = useState('');
      return (
        <form
          noValidate
          aria-label="Form"
          onReset={(event) => {
            resets += 1;
            if (resets === 2) {
              event.preventDefault();
            }
          }}
        >
          <NumberInput
            label={label}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </form>
      );
    }
    let resets = 0;
    const { rerender } = render(<ControlledForm label="Amount" />);
    const user = userEvent.setup();
    const input = screen.getByRole('textbox');
    const form = screen.getByRole('form') as HTMLFormElement;

    await user.type(input, '5x');
    await user.tab();

    expect(input).toHaveAttribute('aria-invalid', 'true');

    act(() => {
      form.reset();
      form.reset();
    });

    expect(resets).toBe(2);

    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'false'));

    expect(input).toHaveValue('');

    rerender(<ControlledForm label="Price" />);

    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  test('a stopped form reset keeps the text and the mark', async () => {
    function ControlledForm() {
      const [value, setValue] = useState('');
      return (
        <form noValidate onReset={(event) => event.preventDefault()}>
          <NumberInput
            label="Amount"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <button type="reset">Reset</button>
        </form>
      );
    }
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<ControlledForm />);
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const input = screen.getByRole('textbox');

      await user.type(input, '5x');
      await user.tab();
      await user.click(screen.getByRole('button', { name: 'Reset' }));
      await act(() => vi.runAllTimersAsync());

      expect(input).toHaveValue('5x');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    } finally {
      vi.useRealTimers();
    }
  });

  test('a field switched to multiline still follows form resets', async () => {
    function Switching() {
      const [value, setValue] = useState('');
      const [multiline, setMultiline] = useState(false);
      return (
        <form noValidate>
          <NumberInput
            label="Amount"
            multiline={multiline}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <button type="button" onClick={() => setMultiline(true)}>
            Multiline
          </button>
          <button type="reset">Reset</button>
        </form>
      );
    }
    render(<Switching />);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Multiline' }));
    const textarea = screen.getByRole('textbox');

    expect(textarea.tagName).toBe('TEXTAREA');

    await user.type(textarea, '5x');
    await user.tab();

    expect(textarea).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(textarea).toHaveValue(''));

    expect(textarea).toHaveAttribute('aria-invalid', 'false');
  });

  test('does not read kept text again when only other props change', async () => {
    const read = vi.spyOn(numberStyleFor('en-US'), 'read');
    try {
      const { rerender } = render(
        <NumberInput label="Amount" locale="en-US" />,
      );
      const user = userEvent.setup();
      const input = screen.getByRole('textbox');

      await user.type(input, '1,5');
      await user.tab();

      expect(input).toHaveAttribute('aria-invalid', 'true');

      read.mockClear();
      rerender(<NumberInput label="Price" locale="en-US" />);

      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(read).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
    }
  });

  test('treats NaN and empty string min/max as unset limits', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <NumberInput label="Amount" min={NaN} max={NaN} onChange={onChange} />,
    );
    const input = screen.getByRole('textbox');

    await user.type(input, '-42');
    await user.tab();

    expect(input).toHaveValue('-42');
    expect(lastValue(onChange)).toBe('-42');

    rerender(<NumberInput label="Amount" min="" max="" onChange={onChange} />);
    await user.clear(input);
    await user.type(input, '42');
    await user.tab();

    expect(input).toHaveValue('42');
    expect(lastValue(onChange)).toBe('42');
  });

  test('does not clamp or mark unreadable on blur when inside a disabled fieldset', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <NumberInput label="Amount" min={0} max={10} onChange={onChange} />
        <button type="button">Outside</button>
      </fieldset>,
    );
    const input = screen.getByRole('textbox');
    await user.type(input, '50');
    onChange.mockClear();

    const fieldset = screen.getByTestId<HTMLFieldSetElement>('fieldset');
    act(() => {
      fieldset.disabled = true;
    });
    fireEvent.blur(input);

    expect(input).toHaveValue('50');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('omits input-only attributes when multiline renders a textarea and still submits fixed-format form value', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <NumberInput
          label="Amount"
          name="amount"
          locale="nb"
          multiline
          min={0}
          max={100}
        />
      </form>,
    );
    const textarea = screen.getByRole('textbox');
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(textarea.tagName).toBe('TEXTAREA');
    expect(textarea).not.toHaveAttribute('type');
    expect(textarea).not.toHaveAttribute('pattern');
    expect(textarea).not.toHaveAttribute('min');
    expect(textarea).not.toHaveAttribute('max');

    await user.type(textarea, '12,5');

    expect(new FormData(form).get('amount')).toBe('12.5');
  });
});
