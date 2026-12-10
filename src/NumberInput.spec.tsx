import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { useInputState } from './Input';
import { LocaleProvider } from './LocaleProvider';
import { NumberInput } from './NumberInput';

// The value that the last `onChange` gave.
const lastValue = (onChange: ReturnType<typeof vi.fn>) =>
  onChange.mock.lastCall?.[0].target.value;

test('default renders expected input attributes', async () => {
  render(<NumberInput />);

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

test('renders as textarea, multiline, and with adornments', () => {
  const { unmount: unmountAs } = render(<NumberInput as="textarea" />);
  expect(screen.getByRole('textbox').tagName).toBe('TEXTAREA');
  unmountAs();

  for (const multiline of [true, false]) {
    const { unmount } = render(<NumberInput multiline={multiline} />);
    expect(screen.getByRole('textbox').tagName, `multiline=${multiline}`).toBe(
      multiline ? 'TEXTAREA' : 'INPUT',
    );
    unmount();
  }

  render(
    <NumberInput
      startAdornment={<span>Start</span>}
      endAdornment={<span>End</span>}
    />,
  );
  expect(screen.getByText('Start')).toBeInTheDocument();
  expect(screen.getByText('End')).toBeInTheDocument();
});

test('controlled value preserves signed decimals, follows external updates, and handles NaN', async () => {
  const user = userEvent.setup();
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
  const { unmount } = render(<Controlled />);
  const input = screen.getByRole('textbox');
  await user.type(input, '-0.5');
  expect(screen.getByTestId('value')).toHaveTextContent('-0.5');
  await user.tab();
  expect(input).toHaveValue('-0.5');
  expect(input).toBeValid();
  unmount();

  const { rerender, unmount: unmountExternal } = render(
    <NumberInput value={-12} />,
  );
  const externalInput = screen.getByRole('textbox');
  rerender(<NumberInput value={-24} />);
  expect(externalInput).toHaveValue('-24');
  await user.click(externalInput);
  await user.tab();
  expect(externalInput).toHaveValue('-24');
  rerender(<NumberInput value={undefined} />);
  expect(externalInput).toHaveValue('');
  unmountExternal();

  const onChange = vi.fn();
  render(<NumberInput value={NaN} onChange={onChange} />);
  const nanInput = screen.getByRole('textbox');
  expect(nanInput).toHaveValue('');
  await user.type(nanInput, '-');
  expect(nanInput).toHaveValue('-');
  expect(lastValue(onChange)).toBe('');
});

test('reads comma decimals, allows negative numbers without min, and empties lone minus on blur', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { unmount } = render(<NumberInput onChange={onChange} />);
  const input = screen.getByRole('textbox');

  await user.type(input, '1,5');
  expect(lastValue(onChange)).toBe('1.5');
  await user.tab();
  expect(input).toHaveValue('1.5');
  unmount();

  const onBlur = vi.fn();
  render(<NumberInput onBlur={onBlur} />);
  const negInput = screen.getByRole('textbox');
  await user.type(negInput, '-3');
  await user.tab();
  expect(negInput).toHaveValue('-3');

  await user.clear(negInput);
  await user.type(negInput, '-');
  await user.tab();
  expect(negInput).toHaveValue('');
  expect(onBlur).toHaveBeenCalledTimes(2);
});

test('clamps to min and max on blur and preserves explicit max of zero', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<NumberInput min={-100} max={0} />);
  expect(screen.getByRole('textbox')).toHaveAttribute('max', '0');
  unmount();

  const onChange = vi.fn();
  render(<NumberInput min={1} max={10} onChange={onChange} />);
  const input = screen.getByRole('textbox');

  await user.type(input, '50');
  await user.tab();
  expect(input).toHaveValue('10');
  expect(lastValue(onChange)).toBe('10');

  await user.clear(input);
  await user.type(input, '-3');
  await user.tab();
  expect(input).toHaveValue('1');
});

test('skips clamping on blur when readOnly or disabled while focused', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onBlur = vi.fn();
  const { unmount } = render(
    <NumberInput
      min={1}
      max={10}
      defaultValue="50"
      readOnly
      onChange={onChange}
      onBlur={onBlur}
    />,
  );
  const readOnlyInput = screen.getByRole('textbox');
  await user.click(readOnlyInput);
  await user.tab();
  expect(readOnlyInput).toHaveValue('50');
  expect(onChange).not.toHaveBeenCalled();
  expect(onBlur).toHaveBeenCalledTimes(1);
  unmount();

  const { rerender } = render(<NumberInput max={10} onChange={onChange} />);
  const input = screen.getByRole('textbox');
  await user.type(input, '-');
  rerender(<NumberInput max={10} onChange={onChange} disabled />);
  // A browser moves focus away from a field that turns disabled.
  fireEvent.blur(input);
  expect(input).toHaveValue('-');
});

test('uncontrolled defaultValue normalizes on blur, works with useInputState, and continues working after form reset', async () => {
  const user = userEvent.setup();
  const consoleError = vi.spyOn(console, 'error');
  try {
    const onChange = vi.fn();
    const { unmount } = render(
      <NumberInput defaultValue="1,5" onChange={onChange} />,
    );
    const input = screen.getByRole('textbox');
    expect(input).toHaveValue('1,5');

    await user.click(input);
    await user.tab();
    expect(input).toHaveValue('1.5');

    await user.type(input, '2');
    expect(input).toHaveValue('1.52');
    expect(lastValue(onChange)).toBe('1.52');
    expect(consoleError).not.toHaveBeenCalled();
    unmount();
  } finally {
    consoleError.mockRestore();
  }

  function WithState() {
    return <NumberInput aria-label="Amount" {...useInputState('')} />;
  }
  const { unmount: unmountState } = render(<WithState />);
  await user.type(screen.getByRole('textbox'), '12');
  expect(screen.getByRole('textbox')).toHaveValue('12');
  unmountState();

  const ref = createRef<HTMLInputElement>();
  render(
    <form>
      <NumberInput aria-label="Amount" defaultValue="5" ref={ref} />
      <button type="reset">Reset</button>
    </form>,
  );
  const resetInput = screen.getByRole('textbox', { name: 'Amount' });
  expect(ref.current).toBe(resetInput);
  await user.clear(resetInput);
  await user.type(resetInput, '12');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(resetInput).toHaveValue('5'));
  // The field still works after the reset.
  await user.type(resetInput, '0');
  expect(resetInput).toHaveValue('50');
});

test('controlled value reflects parent clamping, rounding, fixed values, and zero fallback', async () => {
  const user = userEvent.setup();
  const onBlur = vi.fn();
  function Clamped() {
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
  const { unmount: unmountClamped } = render(<Clamped />);
  const clampedInput = screen.getByRole('textbox');
  await user.type(clampedInput, '5');
  expect(clampedInput).toHaveValue('10');
  await user.tab();
  expect(clampedInput).toHaveValue('10');
  expect(onBlur).toHaveBeenCalledTimes(1);
  unmountClamped();

  function Rounded() {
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
  const { unmount: unmountRounded } = render(<Rounded />);
  const roundedInput = screen.getByRole('textbox');
  await user.type(roundedInput, '2.6');
  expect(roundedInput).toHaveValue('3');
  await user.clear(roundedInput);
  expect(roundedInput).toHaveValue('');
  unmountRounded();

  const { unmount: unmountFixed } = render(<NumberInput value={7} />);
  await user.type(screen.getByRole('textbox'), '1');
  expect(screen.getByRole('textbox')).toHaveValue('7');
  unmountFixed();

  function ZeroFallback() {
    const [value, setValue] = useState(5);
    return (
      <NumberInput
        min={-10}
        value={value}
        onChange={(event) => setValue(+event.target.value)}
      />
    );
  }
  render(<ZeroFallback />);
  const zeroInput = screen.getByRole('textbox');
  await user.clear(zeroInput);
  expect(zeroInput).toHaveValue('0');
  await user.type(zeroInput, '-', {
    initialSelectionStart: 0,
    initialSelectionEnd: 1,
  });
  expect(zeroInput).toHaveValue('0');
});

// The decimal keypad on iPhones has no minus key.
test('sets inputmode to text when negative numbers are allowed and decimal otherwise', () => {
  const cases = [
    ['no min', 'text', {}],
    ['a min below 0', 'text', { min: -5 }],
    ['min 0', 'decimal', { min: 0 }],
    ['a min above 0', 'decimal', { min: '1' }],
  ] as const;

  for (const [label, inputMode, props] of cases) {
    const { unmount } = render(<NumberInput aria-label="Amount" {...props} />);
    expect(screen.getByLabelText('Amount'), label).toHaveAttribute(
      'inputmode',
      inputMode,
    );
    unmount();
  }
});

describe('NumberInput with a locale', () => {
  test('reads and formats localized numbers across locales', async () => {
    const user = userEvent.setup();
    const cases = [
      ['en-US', '1,234.5', '1234.5', '1234.5'],
      ['de', '1.234,5', '1234.5', '1234,5'],
      ['nb', '1 234,5', '1234.5', '1234,5'],
      ['nb', '1\u00a0234,5', '1234.5', '1234,5'],
      ['nb', '\u22121 234,5', '-1234.5', '-1234,5'],
      ['en-US', '1,234.', '1234', '1234'],
      ['nb', '1,5', '1.5', '1,5'],
      ['nb', '1.5', '1.5', '1,5'],
      ['de', '1.500', '1500', '1500'],
    ] as const;

    for (const [locale, typed, normalized, afterBlur] of cases) {
      const onChange = vi.fn();
      const { unmount } = render(
        <NumberInput locale={locale} onChange={onChange} />,
      );
      const input = screen.getByRole('textbox');

      await user.type(input, typed);
      expect(lastValue(onChange), `${locale} ${typed}`).toBe(normalized);
      expect(input, `${locale} ${typed} valid`).toBeValid();

      // Written back with the locale's decimal mark, without groups.
      await user.tab();
      expect(input, `${locale} ${typed} after blur`).toHaveValue(afterBlur);
      unmount();
    }
  });

  test('returns empty value and keeps invalid localized text on blur', async () => {
    const user = userEvent.setup();
    const cases = [
      ['en-US', '1,2,3'],
      ['en-US', '1.234.5'],
      ['en-US', '1,23'],
      ['en-US', '1,5'],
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
    ] as const;

    for (const [locale, typed] of cases) {
      const onChange = vi.fn();
      const { unmount } = render(
        <NumberInput locale={locale} onChange={onChange} />,
      );
      const input = screen.getByRole('textbox');

      await user.type(input, typed);
      expect(input, `${locale} ${typed}`).toHaveValue(typed);
      expect(lastValue(onChange), `${locale} ${typed}`).toBe('');

      // The text is kept on blur, so the user can fix it.
      await user.tab();
      expect(input, `${locale} ${typed} after blur`).toHaveValue(typed);
      if (locale === 'en-US' && typed === '1,5') {
        expect(input).toBeInvalid();
      }
      unmount();
    }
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

  test('pattern matches the text the field reads across locales', async () => {
    // `1e999` is left out: the pattern can not tell that it is too large.
    const texts = [
      ...['1', '1,5', '1.5', '1,234.5', '1.234,5', '1 234,5', '1\u00a0234,5'],
      ...['1,2,3', '1.234.5', '12 3456', '1 2', ',5', '.5', '1,', '1.', ','],
      ...['1,5,', '1.5,', '1 234,', '1 234.', '1,234.', '1.234,', '1,,'],
      ...['-1,5', '+1,5', '\u22121 234,5', '1e3', '1,5e3', ' 12 ', 'abc', '1a'],
    ];
    const user = userEvent.setup();

    for (const locale of ['nb', 'de', 'en-US', 'fr', 'de-CH']) {
      const onChange = vi.fn();
      const { unmount } = render(
        <NumberInput locale={locale} onChange={onChange} />,
      );
      const input = screen.getByRole('textbox');
      const pattern = new RegExp(`^(?:${input.getAttribute('pattern')})$`, 'v');

      for (const text of texts) {
        await user.clear(input);
        await user.type(input, text);
        expect(pattern.test(text), `${locale}: ${text}`).toBe(
          lastValue(onChange) !== '',
        );
      }
      unmount();
    }
  });

  test('takes locale from LocaleProvider and formats controlled and default values', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { unmount } = render(
      <LocaleProvider locale="nb-NO">
        <NumberInput onChange={onChange} />
      </LocaleProvider>,
    );
    const input = screen.getByRole('textbox');
    await user.type(input, '1 234,5');
    expect(lastValue(onChange)).toBe('1234.5');
    await user.tab();
    expect(input).toHaveValue('1234,5');
    unmount();

    const { rerender, unmount: unmountControlled } = render(
      <NumberInput locale="nb" value={1.5} />,
    );
    const controlled = screen.getByRole('textbox');
    expect(controlled).toHaveValue('1,5');
    rerender(<NumberInput locale="nb" value="2.5" />);
    expect(controlled).toHaveValue('2,5');
    rerender(<NumberInput locale="de" value="1234.5" />);
    expect(controlled).toHaveValue('1234,5');
    rerender(<NumberInput locale="nb" value="3,5" />);
    expect(controlled).toHaveValue('3,5');
    unmountControlled();

    render(<NumberInput locale="nb" defaultValue={0.25} />);
    expect(screen.getByRole('textbox')).toHaveValue('0,25');
  });

  test('preserves typed text when parent echoes and reformats on locale change', async () => {
    const user = userEvent.setup();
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
    const { unmount } = render(<Controlled />);
    const controlled = screen.getByRole('textbox');
    await user.type(controlled, '-0,');
    expect(controlled).toHaveValue('-0,');
    await user.clear(controlled);
    await user.type(controlled, '1.234,5');
    expect(controlled).toHaveValue('1.234,5');
    await user.tab();
    expect(controlled).toHaveValue('1234,5');
    unmount();

    const { rerender } = render(<NumberInput locale="nb" />);
    const input = screen.getByRole('textbox');
    await user.type(input, '1 234,5');
    rerender(<NumberInput locale="en-US" />);
    expect(input).toHaveValue('1234.5');

    await user.clear(input);
    await user.type(input, 'abc');
    rerender(<NumberInput locale="nb" />);
    expect(input).toHaveValue('abc');
  });

  test('validates pattern regexes per locale', () => {
    const cases = [
      [undefined, ['1,5', '-1.5', '1 234,5', '\u22123'], ['1,234.5', 'abc']],
      ['nb', ['1 234,5', '1.5', '-1,5', '1e3'], ['1,234.5', '12 3456', 'abc']],
      ['de', ['1.234,5', '+1,5'], ['1,234.5', '1.5']],
      ['en-US', ['1,234.5', '.5'], ['1,5', '1,2,3', '1,5.0.0', 'abc']],
    ] as const;

    for (const [locale, valid, invalid] of cases) {
      const { unmount } = render(<NumberInput locale={locale} />);
      const pattern = screen.getByRole('textbox').getAttribute('pattern')!;
      // Browsers read `pattern` with the `v` flag.
      const regex = new RegExp(`^(?:${pattern})$`, 'v');
      for (const text of valid) {
        expect(regex.test(text), `${locale} valid: ${text}`).toBe(true);
      }
      for (const text of invalid) {
        expect(regex.test(text), `${locale} invalid: ${text}`).toBe(false);
      }
      unmount();
    }
  });
});
