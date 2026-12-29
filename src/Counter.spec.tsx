import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, type HTMLProps, startTransition, useState } from 'react';

import { Counter, useCounterState } from './Counter';
import { LocaleProvider } from './LocaleProvider';

function Controlled(props: Parameters<typeof Counter>[0]) {
  const state = useCounterState('');
  return <Counter aria-label="Amount" {...props} {...state} />;
}

const input = () => screen.getByRole('spinbutton');

test.each([
  { min: 0.5, max: 3, initial: 0.5 },
  { min: 0, max: 1.5, initial: 1 },
])('submits a step with limits $min to $max', async ({ min, max, initial }) => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(
    <LocaleProvider locale="nb">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(new FormData(event.currentTarget).get('amount'));
        }}
      >
        <Counter
          name="amount"
          label="Amount"
          min={min}
          max={max}
          defaultValue={initial}
        />
        <button type="submit">Send</button>
      </form>
    </LocaleProvider>,
  );

  await user.click(screen.getByRole('button', { name: 'Øk' }));
  await user.click(screen.getByText('Send'));

  expect(input()).toHaveValue('1,5');
  expect(submit).toHaveBeenCalledWith('1.5');
});

test.each([
  ['readOnly', '{Tab}'],
  ['disabled', '{Enter}'],
  ['fieldset', '{Tab}'],
])(
  'keeps a draft while locked by %s and applies limits on %s after unlocking',
  async (lock, key) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onBlur = vi.fn();

    const field = (active: string) => (
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset disabled={active === 'fieldset'}>
          <Counter
            label="Amount"
            name="amount"
            max={9}
            onChange={onChange}
            onBlur={onBlur}
            readOnly={active === 'readOnly'}
            disabled={active === 'disabled'}
          />
        </fieldset>
      </form>
    );

    const { rerender } = render(field(''));
    const form = screen.getByLabelText<HTMLInputElement>('Amount').form!;

    await user.type(input(), '25');
    onChange.mockClear();

    rerender(field(lock));
    if (lock === 'readOnly') {
      await user.tab();
    } else {
      // jsdom does not blur a focused input when it becomes disabled.
      fireEvent.blur(input());
    }

    expect(input()).toHaveValue('25');
    expect(onChange).not.toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalledOnce();

    rerender(field(''));
    await user.click(input());
    await user.keyboard(key);

    expect(input()).toHaveValue('9');
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange.mock.calls[0][0].target.value).toBe(9);
    expect(new FormData(form).get('amount')).toBe('9');
  },
);

test('an app value that replaces a pending draft is left alone on blur', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();

  function Amount({ replacement }: { replacement?: number }) {
    const [value, setValue] = useState<number | string>('');

    return (
      <Counter
        label="Amount"
        max={9}
        value={replacement ?? value}
        onChange={(event) => {
          setValue(event.target.value);
          onChange(event.target.value);
        }}
      />
    );
  }

  const { rerender } = render(<Amount />);

  await user.type(input(), '25');

  expect(input()).toHaveValue('25');

  onChange.mockClear();

  rerender(<Amount replacement={30} />);
  await user.tab();

  expect(input()).toHaveValue('30');
  expect(onChange).not.toHaveBeenCalled();
});

test('<Counter /> can type decimals and negative numbers', async () => {
  const onChange = vi.fn();
  render(<Counter aria-label="Amount" onChange={onChange} />);

  await userEvent.type(input(), '-1.5');

  expect(input()).toHaveValue('-1.5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: -1.5 }),
    }),
  );

  await userEvent.clear(input());
  await userEvent.type(input(), '1.05');

  expect(input()).toHaveValue('1.05');
});

test('<Counter /> keeps unfinished numbers when controlled', async () => {
  render(<Controlled />);

  await userEvent.type(input(), '2.');

  expect(input()).toHaveValue('2.');

  await userEvent.type(input(), '5');

  expect(input()).toHaveValue('2.5');

  await userEvent.clear(input());
  await userEvent.type(input(), '.');

  expect(input()).toHaveValue('.');
});

// A mark is read as a decimal mark, unless the locale puts it between
// groups. Then it is ignored, like a letter, so 1.500 in German is not 1.5.
test.each([
  ['nb-NO', '1,5', '1,5', 1.5],
  ['nb-NO', '1.5', '1.5', 1.5],
  ['de-CH', '1,5', '1,5', 1.5],
  ['de-DE', '1,5', '1,5', 1.5],
  ['de-DE', '1.500', '1500', 1500],
  ['en-US', '1,500', '1500', 1500],
  [undefined, '1,500', '1500', 1500],
  [undefined, '1.5', '1.5', 1.5],
])(
  '<Counter /> in %s reads "%s" as %s',
  async (locale, typed, shown, number) => {
    const onChange = vi.fn();
    render(
      <LocaleProvider locale={locale}>
        <Counter aria-label="Amount" onChange={onChange} />
      </LocaleProvider>,
    );

    await userEvent.type(input(), typed);

    expect(input()).toHaveValue(shown);
    expect(input()).toHaveAttribute('aria-valuenow', String(number));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        target: expect.objectContaining({ value: number }),
      }),
    );
  },
);

test('<Counter /> ignores letters and clamps to min and max on blur', async () => {
  render(<Controlled min={0} max={10} />);

  await userEvent.type(input(), '5a');

  expect(input()).toHaveValue('5');

  await userEvent.clear(input());
  await userEvent.type(input(), '15');

  expect(input()).toHaveValue('15');

  await userEvent.tab();

  expect(input()).toHaveValue('10');
});

test('<Counter /> steps without float errors', async () => {
  render(<Counter aria-label="Amount" defaultValue={0.1} step={0.2} />);

  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('0.3');

  await userEvent.click(input());
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');

  expect(input()).toHaveValue('-0.1');
});

test('<Counter /> Home and End go to min and max, only when they are set', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Counter aria-label="Amount" defaultValue={3} />);

  await user.click(input());
  await user.keyboard('{Home}{End}');

  expect(input()).toHaveValue('3');

  rerender(<Counter aria-label="Amount" defaultValue={3} min={1} max={9} />);
  await user.keyboard('{Home}');

  expect(input()).toHaveValue('1');

  await user.keyboard('{End}');

  expect(input()).toHaveValue('9');
});

test('<Counter /> calls its own onKeyDown and keeps the arrow keys', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  render(
    <Counter aria-label="Amount" defaultValue={1} onKeyDown={onKeyDown} />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}');

  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(input()).toHaveValue('2');
});

test('<Counter /> lets onKeyDown stop the default handling', async () => {
  const user = userEvent.setup();
  render(
    <Counter
      aria-label="Amount"
      defaultValue={1}
      onKeyDown={(e) => e.preventDefault()}
    />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}');

  expect(input()).toHaveValue('1');
});

test('<Counter readOnly /> can not be changed with buttons or keys', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Counter
      aria-label="Amount"
      defaultValue={5}
      min={1}
      max={9}
      readOnly
      onChange={onChange}
    />,
  );

  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();

  await user.click(input());
  await user.keyboard('{ArrowUp}{ArrowDown}{Home}{End}');

  expect(input()).toHaveValue('5');
  expect(onChange).not.toHaveBeenCalled();
});

test('<Counter ref /> gets the input', () => {
  const ref = createRef<HTMLInputElement>();
  render(<Counter aria-label="Amount" defaultValue={1} ref={ref} />);

  expect(ref.current).toBe(input());
});

test('<Counter /> uses a decimal keyboard only when needed', () => {
  const { rerender } = render(<Counter aria-label="Amount" min={0} />);

  expect(input()).toHaveAttribute('inputmode', 'numeric');
  expect(input()).toHaveAttribute('pattern', '[0-9]*');

  rerender(<Counter aria-label="Amount" step={0.5} min={0} />);

  expect(input()).toHaveAttribute('inputmode', 'decimal');
  expect(input()).not.toHaveAttribute('pattern');
});

// The number keypads on iPhones have no minus key.
test.each([
  ['no min', {}],
  ['a min below 0', { min: -10 }],
  ['a min below 0 and a decimal step', { min: -10, step: 0.5 }],
])('<Counter /> with %s shows a keyboard with a minus key', (_, props) => {
  render(<Counter aria-label="Amount" {...props} />);

  expect(input()).toHaveAttribute('inputmode', 'text');
  expect(input()).not.toHaveAttribute('pattern');
});

test('<Counter /> syncs a new value from the parent', () => {
  const { rerender } = render(
    <Counter aria-label="Amount" value={1} onChange={() => {}} />,
  );
  rerender(<Counter aria-label="Amount" value={7} onChange={() => {}} />);

  expect(input()).toHaveValue('7');

  rerender(<Counter aria-label="Amount" value="" onChange={() => {}} />);

  expect(input()).toHaveValue('');
});

test('<Counter /> buttons move focus to the input on devices without touch', async () => {
  const spy = vi.spyOn(document, 'createEvent').mockImplementation(() => {
    throw new Error('Not supported');
  });

  render(<Controlled />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('1');
  expect(input()).toHaveFocus();

  spy.mockRestore();
});

test('<Counter /> buttons do not move focus on touch devices', async () => {
  render(<Controlled />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('1');
  expect(input()).not.toHaveFocus();
});

test('<Counter id /> gives the container its own id', () => {
  render(<Controlled id="amount" />);

  expect(input()).toHaveAttribute('id', 'amount');
  expect(document.getElementById('amount-container')).toContainElement(input());
});

test.each([
  [1e-7, '0.0000001'],
  [1.25e-7, '0.000000125'],
  [1e-101, `0.${'0'.repeat(100)}1`],
] as const)(
  'steps by %s without losing the fraction',
  async (step, expected) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Counter
        label="Amount"
        defaultValue={0}
        step={step}
        onChange={onChange}
      />,
    );

    await user.click(input());
    await user.keyboard('{ArrowUp}');

    expect(input()).toHaveValue(expected);
    expect(onChange.mock.lastCall?.[0].target.value).toBe(step);

    await user.click(screen.getByRole('button', { name: 'Decrease' }));

    expect(input()).toHaveValue('0');
  },
);

test('<Counter /> stays empty when the step is not a number', async () => {
  render(<Controlled step="abc" />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('');
});

test('<Counter /> tells screen readers the number, the limits and errors', async () => {
  const user = userEvent.setup();
  render(
    <Counter aria-label="Tickets" defaultValue={2} min={1} max={4} error />,
  );

  expect(input()).toHaveAttribute('aria-valuenow', '2');
  expect(input()).toHaveAttribute('aria-valuemin', '1');
  expect(input()).toHaveAttribute('aria-valuemax', '4');
  expect(input()).toBeInvalid();

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveAttribute('aria-valuenow', '3');

  await user.clear(input());

  expect(input()).not.toHaveAttribute('aria-valuenow');
});

test('<Counter /> leaves out limits it does not have', () => {
  render(<Counter aria-label="Amount" />);

  expect(input()).not.toHaveAttribute('aria-valuemin');
  expect(input()).not.toHaveAttribute('aria-valuemax');
  expect(input()).not.toBeInvalid();
});

test('<Counter /> leaves out min and max when they are not set', () => {
  render(<Counter aria-label="Guests" defaultValue={1} />);

  const field = screen.getByRole('spinbutton', { name: 'Guests' });

  expect(field).not.toHaveAttribute('min');
  expect(field).not.toHaveAttribute('max');
});

test('<Counter /> lets you type a number below min, and clamps it on blur', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onBlur = vi.fn();
  function Field() {
    const state = useCounterState('');
    return (
      <Counter
        aria-label="Age"
        min={18}
        max={99}
        value={state.value}
        onChange={(e) => {
          onChange(e.target.value);
          state.onChange?.(e);
        }}
        onBlur={onBlur}
      />
    );
  }
  render(<Field />);

  await user.type(input(), '25');

  expect(input()).toHaveValue('25');
  expect(onChange).toHaveBeenLastCalledWith(25);

  await user.clear(input());
  await user.type(input(), '5');

  expect(input()).toHaveValue('5');

  await user.tab();

  expect(input()).toHaveValue('18');
  expect(onChange).toHaveBeenLastCalledWith(18);
  expect(onBlur).toHaveBeenCalledTimes(1);

  await user.clear(input());
  await user.type(input(), '150');

  expect(input()).toHaveValue('150');

  await user.tab();

  expect(input()).toHaveValue('99');
  expect(onChange).toHaveBeenLastCalledWith(99);
});

test('<Counter /> leaves a number within the limits alone on blur', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Counter aria-label="Amount" min={1} max={9} onChange={onChange} />);

  await user.type(input(), '5');
  await user.tab();

  expect(input()).toHaveValue('5');
  expect(onChange).toHaveBeenCalledTimes(1);

  // Text without a number is not left in the field.
  await user.clear(input());
  await user.type(input(), '-');
  await user.tab();

  expect(input()).toHaveValue('');
});

test('<Counter /> arrow keys move a typed number into the limits', async () => {
  const user = userEvent.setup();
  render(<Controlled min={18} max={99} />);

  await user.type(input(), '2');

  expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();

  await user.keyboard('{ArrowUp}');

  expect(input()).toHaveValue('18');

  await user.clear(input());
  await user.type(input(), '150');

  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();

  await user.keyboard('{ArrowDown}');

  expect(input()).toHaveValue('99');
});

test('<Counter /> leaves a value from the app alone on blur', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Counter
      aria-label="Amount"
      value={50}
      min={1}
      max={10}
      onChange={onChange}
    />,
  );

  await user.click(input());
  await user.tab();

  expect(input()).toHaveValue('50');
  expect(onChange).not.toHaveBeenCalled();
});

test.each([
  ['nb-NO', '1,5', '2,5', 'Øk'],
  [undefined, '1.5', '2.5', 'Increase'],
])(
  '<Counter /> shows a number with the decimal mark of %s',
  async (locale, typed, shown, increase) => {
    render(
      <LocaleProvider locale={locale}>
        <Counter aria-label="Amount" />
      </LocaleProvider>,
    );
    await userEvent.type(input(), typed);
    await userEvent.click(screen.getByRole('button', { name: increase }));

    expect(input()).toHaveValue(shown);
    expect(input()).toHaveAttribute('aria-valuenow', '2.5');
  },
);

test('<Counter /> goes back to defaultValue on a form reset', async () => {
  const user = userEvent.setup();
  render(
    <form>
      <Counter aria-label="Amount" defaultValue={2} />
      <button type="reset">Reset</button>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('3');

  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(input()).toHaveValue('2'));

  expect(input()).toHaveAttribute('aria-valuenow', '2');
});

test('<Counter /> keeps its value when another form is reset', async () => {
  const user = userEvent.setup();
  render(
    <>
      <form>
        <Counter aria-label="Amount" defaultValue={2} />
      </form>
      <form>
        <button type="reset">Reset</button>
      </form>
    </>,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await new Promise((resolve) => setTimeout(resolve));

  expect(input()).toHaveValue('3');
});

test('<Counter error disabled /> has the state on the input, not the wrapper', () => {
  render(<Controlled id="amount" error disabled />);
  const container = document.getElementById('amount-container')!;

  // A div with no role can not be invalid or disabled, and is not a tab stop.
  expect(container).not.toHaveAttribute('aria-invalid');
  expect(container).not.toHaveAttribute('aria-disabled');
  expect(container).not.toHaveAttribute('tabindex');
  expect(container).toHaveAttribute('data-error', 'true');
  expect(input()).toHaveAttribute('aria-invalid', 'true');
  expect(input()).toBeDisabled();
});

describe('<Counter /> in a form', () => {
  const sent = vi.fn();

  function Order(props: Parameters<typeof Counter>[0]) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sent(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <Counter aria-label="Amount" name="amount" {...props} />
        <button type="submit">Send</button>
      </form>
    );
  }

  beforeEach(() => sent.mockReset());

  test.each([
    { replies: [45, 46], submitted: 9 },
    { replies: [46, 45], submitted: 9 },
    // The app returns to a number it already accepted.
    { replies: [45, 46, 45], submitted: 45 },
    // An unrelated value cancels the edit, including outstanding changes.
    { replies: [45, 30, 46], submitted: 46 },
  ])(
    'typing faster than the parent updates value ($replies) submits $submitted after blur',
    async ({ replies, submitted }) => {
      const user = userEvent.setup();
      const changes: (number | string)[] = [];
      const order = (value: number | string) => (
        <Order
          max={9}
          value={value}
          onChange={(event) => changes.push(event.target.value)}
        />
      );
      const { rerender } = render(order(4));

      // Both keystrokes start from 4. Deliver the parent updates separately
      // so the test does not depend on how fast the user types.
      await user.click(input());
      await user.keyboard('{ArrowRight}56');

      expect(changes).toEqual([45, 46]);

      for (const value of replies) {
        rerender(order(value));

        expect(input()).toHaveValue(String(value));
      }

      await user.tab();
      if (submitted === 9) {
        expect(changes).toEqual([45, 46, 9]);

        rerender(order(changes[2]));
      } else {
        expect(changes).toEqual([45, 46]);
      }
      await user.click(screen.getByRole('button', { name: 'Send' }));

      expect(sent).toHaveBeenCalledExactlyOnceWith({
        amount: String(submitted),
      });
    },
  );

  test.each(['transition', 'timer'])(
    'blur applies the limits after a %s returns the typed number',
    async (delay) => {
      const user = userEvent.setup();
      const changed = vi.fn();

      function Quantity() {
        const [count, setCount] = useState(4);

        return (
          <Order
            max={9}
            value={count}
            onChange={(event) => {
              const next = Number(event.target.value);
              changed(next);
              if (delay === 'transition') {
                startTransition(() => setCount(next));
              } else {
                setTimeout(() => setCount(next));
              }
            }}
          />
        );
      }

      render(<Quantity />);
      const amount = screen.getByRole<HTMLInputElement>('spinbutton');

      await user.click(amount);
      await user.paste('12');
      await waitFor(() => expect(amount).toHaveValue('12'));

      await user.tab();

      await waitFor(() => expect(amount).toHaveValue('9'));

      expect(changed.mock.calls).toEqual([[12], [9]]);

      await user.click(screen.getByRole('button', { name: 'Send' }));

      expect(sent).toHaveBeenCalledExactlyOnceWith({ amount: '9' });
    },
  );

  test.each([
    ['{Tab}', '', '0', '1'],
    ['{Enter}', '', '0', '1'],
    ['{Tab}', '12.5', '13', '9'],
    ['{Enter}', '12.5', '13', '9'],
  ])(
    '%s applies limits when the parent converts "%s" to %s',
    async (key, text, draft, fixed) => {
      const user = userEvent.setup();
      const changed = vi.fn();

      function Quantity() {
        const [count, setCount] = useState(4);

        return (
          <Order
            min={1}
            max={9}
            step={0.5}
            value={count}
            onChange={(event) => {
              changed(event.target.value);
              setCount(Math.round(Number(event.target.value)));
            }}
          />
        );
      }

      render(<Quantity />);
      const amount = screen.getByRole<HTMLInputElement>('spinbutton');

      if (text) {
        await user.click(amount);
        await user.paste(text);
      } else {
        await user.clear(amount);
      }

      expect(amount).toHaveValue(draft);

      changed.mockClear();

      await user.keyboard(key);

      expect(amount).toHaveValue(fixed);
      expect(changed).toHaveBeenCalledExactlyOnceWith(Number(fixed));
      expect(new FormData(amount.form!).get('amount')).toBe(fixed);

      if (key === '{Enter}') {
        expect(sent).toHaveBeenCalledExactlyOnceWith({ amount: fixed });
      }
    },
  );

  test('Enter moves a typed number into the limits before the form is sent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Order min={1} max={10} onChange={onChange} />);

    await user.type(input(), '50{Enter}');

    expect(sent).toHaveBeenLastCalledWith({ amount: '10' });
    expect(input()).toHaveValue('10');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        target: expect.objectContaining({ value: 10 }),
      }),
    );
  });

  test.each(['{Enter}', '{Tab}'])(
    'a lone minus is cleared on %s',
    async (key) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Order onChange={onChange} />);

      await user.type(input(), `-${key}`);

      expect(input()).toHaveValue('');
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          target: expect.objectContaining({ value: '' }),
        }),
      );

      if (key === '{Enter}') {
        expect(sent).toHaveBeenLastCalledWith({ amount: '' });
      }
    },
  );

  test.each([{ isComposing: true }, { keyCode: 229 }])(
    'Enter of an input method does not fix the number: %o',
    async (composing) => {
      const user = userEvent.setup();
      render(<Order min={1} max={10} />);
      await user.type(input(), '50');

      fireEvent.keyDown(input(), { key: 'Enter', ...composing });

      expect(input()).toHaveValue('50');
    },
  );

  test.each(
    ['ArrowUp', 'ArrowDown', 'Home', 'End'].flatMap((key) => [
      { key, isComposing: true },
      { key, keyCode: 229 },
    ]),
  )('a key in the list of an input method is left alone: %o', (keyEvent) => {
    const onChange = vi.fn();
    render(<Order min={1} max={10} defaultValue={5} onChange={onChange} />);

    const notPrevented = fireEvent.keyDown(input(), keyEvent);

    expect(notPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(input()).toHaveValue('5');
  });

  test('Enter leaves a number within the limits, and a prevented Enter, alone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Order min={1} max={10} onChange={onChange} />);

    await user.type(input(), '5{Enter}');

    expect(sent).toHaveBeenLastCalledWith({ amount: '5' });
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(
      <Order
        min={1}
        max={10}
        onChange={onChange}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />,
    );
    await user.clear(input());
    await user.type(input(), '50{Enter}');

    expect(input()).toHaveValue('50');
  });
});

test('<Counter /> does not call onChange when a key at a limit keeps the number', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Counter
      aria-label="Amount"
      max={10}
      min={0}
      defaultValue={10}
      onChange={onChange}
    />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}{End}');

  expect(onChange).not.toHaveBeenCalled();

  await user.keyboard('{Home}');

  expect(onChange).toHaveBeenCalledTimes(1);

  await user.keyboard('{ArrowDown}{Home}');

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(input()).toHaveValue('0');
});

test('the label names the input unless an accessible name was supplied', () => {
  const { rerender } = render(<Counter label="Count" />);

  expect(input()).toHaveAccessibleName('Count');
  expect(input()).not.toHaveAttribute('label');

  rerender(<Counter label="Count" aria-label="Guests" />);

  expect(input()).toHaveAccessibleName('Guests');
});

test('the default counter icons are decorative', () => {
  render(<Counter aria-label="People" />);
  for (const button of screen.getAllByRole('button')) {
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  }
});

test('accepts the input props used by existing counter wrappers', () => {
  function WrappedCounter(
    props: Omit<HTMLProps<HTMLInputElement>, 'onChange'>,
  ) {
    return <Counter {...props} />;
  }
  render(<WrappedCounter label="Count" defaultValue={3} />);

  expect(input()).toHaveAccessibleName('Count');
  expect(input()).toHaveValue('3');
});

test('form reset clears unfinished typed text and restores FormData on a controlled Counter', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <form data-testid="form">
      <Counter
        label="Count"
        name="count"
        min={-10}
        value=""
        onChange={() => {}}
      />
    </form>,
  );
  const form = screen.getByTestId<HTMLFormElement>('form');

  await user.type(input(), '-');

  expect(input()).toHaveValue('-');
  expect(new FormData(form).get('count')).toBe('');

  act(() => {
    form.reset();
  });

  await waitFor(() => expect(input()).toHaveValue(''));

  expect(new FormData(form).get('count')).toBe('');

  rerender(
    <form data-testid="form">
      <Counter
        label="Count"
        name="count"
        min={-10}
        step={0.1}
        value={5}
        onChange={() => {}}
      />
    </form>,
  );
  await user.type(input(), '{End}.');

  expect(input()).toHaveValue('5.');
  expect(new FormData(form).get('count')).toBe('5');

  act(() => {
    form.reset();
  });

  await waitFor(() => expect(input()).toHaveValue('5'));

  expect(new FormData(form).get('count')).toBe('5');
});
