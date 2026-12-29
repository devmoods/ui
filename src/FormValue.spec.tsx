// How the fields for dates, times and numbers send a fixed format in a form.
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  cloneElement,
  type ComponentType,
  type ReactNode,
  useState,
} from 'react';
import { renderToString } from 'react-dom/server';

import { Counter } from './Counter';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { LocaleProvider } from './LocaleProvider';
import { NumberInput } from './NumberInput';
import { TimePicker } from './TimePicker';

const formElement = () => screen.getByTestId<HTMLFormElement>('form');
const sent = () => [...new FormData(formElement()).entries()];

// By its role, as an open popup has the same name.
const field = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Field' });

const october = { start: new Date(2026, 9, 1), end: new Date(2026, 9, 5) };

function Form({
  children,
  onSend,
}: {
  children: ReactNode;
  onSend?: (entries: unknown[]) => void;
}) {
  return (
    <LocaleProvider locale="en-US">
      <form
        data-testid="form"
        onSubmit={(event) => {
          event.preventDefault();
          onSend?.([...new FormData(event.currentTarget).entries()]);
        }}
      >
        {children}
      </form>
    </LocaleProvider>
  );
}

test('sends a fixed format, and shows the format of the locale', () => {
  render(
    <Form>
      <DatePicker
        aria-label="Date"
        name="date"
        defaultValue={new Date(2026, 9, 2)}
      />
      <TimePicker aria-label="Time" name="time" defaultValue="14:30" />
      <TimePicker name="seconds" showSeconds value="09:05:07" />
      <DateRangePicker
        aria-label="Dates"
        startName="from"
        endName="to"
        defaultValue={october}
      />
    </Form>,
  );

  expect(screen.getByLabelText('Date')).toHaveValue('10/02/2026');
  expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
  expect(screen.getByLabelText('Dates')).toHaveValue('10/01/2026 – 10/05/2026');
  expect(sent()).toEqual([
    ['date', '2026-10-02'],
    ['time', '14:30'],
    ['seconds', '09:05:07'],
    ['from', '2026-10-01'],
    ['to', '2026-10-05'],
  ]);
});

test('a DateRangePicker with a name from JavaScript does not send its text', () => {
  const props = { name: 'dates' } as object;
  render(
    <Form>
      <DateRangePicker startName="from" defaultValue={october} {...props} />
    </Form>,
  );

  expect(sent()).toEqual([['from', '2026-10-01']]);
});

test('formatDate changes what the user sees, and not what is sent', () => {
  render(
    <Form>
      <DatePicker
        label="Field"
        name="date"
        formatDate={(date) => (date ? `Day ${date.getDate()}` : '')}
        defaultValue={new Date(2026, 9, 2)}
      />
    </Form>,
  );

  expect(field()).toHaveValue('Day 2');
  expect(sent()).toEqual([['date', '2026-10-02']]);
});

test('sends an empty text for a missing or invalid value', () => {
  render(
    <Form>
      <DatePicker name="none" value={null} />
      <DatePicker name="invalid" value={new Date('x')} />
      <TimePicker name="time" value="25:00" />
      <DateRangePicker
        startName="from"
        endName="to"
        value={{ start: october.start, end: null }}
      />
    </Form>,
  );

  expect(sent()).toEqual([
    ['none', ''],
    ['invalid', ''],
    ['time', ''],
    ['from', '2026-10-01'],
    ['to', ''],
  ]);
});

test('sends nothing without a name, when disabled, or in a disabled fieldset', () => {
  render(
    <Form>
      <DatePicker value={october.start} />
      <DatePicker name="a" disabled value={october.start} />
      <TimePicker name="b" disabled value="10:00" />
      <DateRangePicker startName="c" endName="d" disabled value={october} />
      <fieldset disabled>
        <DatePicker name="e" value={october.start} />
      </fieldset>
    </Form>,
  );

  expect(sent()).toEqual([]);
});

test('belongs to the form named with form', () => {
  render(
    <>
      <form data-testid="form" id="other" />
      <DatePicker name="date" form="other" value={october.start} />
      <TimePicker name="time" form="other" value="10:00" />
      <DateRangePicker startName="from" form="other" value={october} />
    </>,
  );

  expect(sent()).toEqual([
    ['date', '2026-10-01'],
    ['time', '10:00'],
    ['from', '2026-10-01'],
  ]);
});

/** Renders on the server, runs `type` on the page, and then hydrates it. */
function hydrate(page: ReactNode, type: () => void) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(page);
  document.body.append(container);
  onTestFinished(() => container.remove());
  // Without an event for React, as it is not there yet.
  type();

  render(page, { container, hydrate: true });
}

const fields = [
  {
    name: 'DatePicker',
    element: <DatePicker label="Field" name="it" required />,
    text: '10/2/2026',
    values: [['it', '2026-10-02']],
  },
  {
    name: 'TimePicker',
    element: <TimePicker label="Field" name="it" required />,
    text: '2:30 PM',
    values: [['it', '14:30']],
  },
  {
    name: 'DateRangePicker',
    element: (
      <DateRangePicker label="Field" startName="from" endName="to" required />
    ),
    text: '10/1/2026 - 10/5/2026',
    values: [
      ['from', '2026-10-01'],
      ['to', '2026-10-05'],
    ],
  },
];

describe.each(fields)('$name', ({ element, text, values }) => {
  const Field = element.type as ComponentType<Record<string, unknown>>;

  // Focus is still in the field, like when a keyboard shortcut sends the
  // form.
  test('sends text that was just typed', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<Form onSend={onSend}>{element}</Form>);

    await user.type(field(), text);

    expect(sent().map(([, value]) => value)).toEqual(values.map(() => ''));

    act(() => formElement().requestSubmit());

    expect(onSend.mock.calls).toEqual([[values]]);
  });

  // Like a filter that sends its form at once.
  test('a form sent from onChange has the new value, and onChange runs once', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    // Once, as jsdom has no stop for a submit in a submit.
    const onChange = vi
      .fn()
      .mockImplementationOnce(() => formElement().requestSubmit());
    render(
      <Form onSend={onSend}>
        {cloneElement(element, { onChange })}
        <input aria-label="Next" />
      </Form>,
    );

    await user.type(field(), text);
    await user.click(screen.getByLabelText('Next'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onSend.mock.calls).toEqual([[values]]);
  });

  test('a value the app does not take is not sent later', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(
      <Form onSend={onSend}>
        {cloneElement(element, { value: null, required: false })}
        <input aria-label="Next" />
      </Form>,
    );

    await user.type(field(), text);
    await user.click(screen.getByLabelText('Next'));
    act(() => formElement().requestSubmit());

    expect(sent().map(([, value]) => value)).toEqual(values.map(() => ''));
  });

  test('without a name, text that was just typed reaches the app before the submit', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(
      <Form onSend={() => calls.push('submit')}>
        <Field label="Field" required onChange={() => calls.push('change')} />
      </Form>,
    );

    await user.type(field(), text);
    act(() => formElement().requestSubmit());

    expect(calls).toEqual(['change', 'submit']);
  });

  test('sends text that was typed before the page was hydrated', () => {
    const onSend = vi.fn();
    hydrate(<Form onSend={onSend}>{element}</Form>, () => {
      field().value = text;
    });

    expect(field()).toHaveValue(text);

    act(() => formElement().requestSubmit());

    expect(onSend.mock.calls).toEqual([[values]]);
  });

  test('is not sent when it is required and the typed text can not be used', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<Form onSend={onSend}>{element}</Form>);

    await user.type(field(), 'x');
    act(() => formElement().requestSubmit());

    expect(onSend).not.toHaveBeenCalled();
    expect(field()).toHaveValue('');
    expect(field().validity.valueMissing).toBe(true);
  });

  // Like when a handler of the reset button also sets state.
  test('a render right after a reset does not bring the old value back', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Form>{element}</Form>);
    const empty = sent();

    await user.type(field(), `${text}{Enter}`);

    expect(sent()).toEqual(values);

    act(() => formElement().reset());
    rerender(<Form>{cloneElement(element)}</Form>);

    expect(sent()).toEqual(empty);
    expect(field()).toHaveValue('');

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(sent()).toEqual(empty);
    expect(field()).toHaveValue('');
  });

  test('a cancelled reset keeps the value', async () => {
    const user = userEvent.setup();
    render(<Form>{element}</Form>);
    formElement().addEventListener('reset', (event) => event.preventDefault());

    await user.type(field(), `${text}{Enter}`);

    expect(sent()).toEqual(values);

    act(() => formElement().reset());

    expect(sent()).toEqual(values);

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(sent()).toEqual(values);
  });
});

describe('a form is not sent when the typed text can not be saved', () => {
  const failOnce = () => {
    let failed = false;
    return () => {
      if (!failed) {
        failed = true;
        throw new Error('No connection');
      }
    };
  };
  const cases: Record<string, () => Partial<DatePickerProps>> = {
    'onChange throws': () => ({ name: 'it', onChange: failOnce() }),
    'onChange throws, and it has no name': () => ({ onChange: failOnce() }),
    'parseInput throws': () => {
      const fail = failOnce();
      return {
        name: 'it',
        parseInput: () => {
          fail();
          return october.start;
        },
      };
    },
  };

  test.each(Object.entries(cases))('%s', async (_name, props) => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    const errors: string[] = [];
    // The browser reports the error, and vitest would fail on it.
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      errors.push(event.message);
    };
    window.addEventListener('error', onError);
    onTestFinished(() => window.removeEventListener('error', onError));
    const picker = props();

    function Controlled() {
      const [value, setValue] = useState<Date | null>(null);
      return (
        <Form onSend={onSend}>
          <DatePicker
            label="Field"
            required
            {...picker}
            value={value}
            onChange={(next) => {
              picker.onChange?.(next);
              setValue(next);
            }}
          />
        </Form>
      );
    }
    render(<Controlled />);

    await user.type(field(), '10/1/2026');
    act(() => formElement().requestSubmit());

    expect(errors).toEqual([expect.stringContaining('No connection')]);
    expect(onSend).not.toHaveBeenCalled();

    await user.clear(field());
    await user.type(field(), '10/1/2026');
    act(() => formElement().requestSubmit());

    expect(onSend).toHaveBeenCalledOnce();
    expect(field()).toHaveValue('10/01/2026');
  });
});

test('Enter still sends a form without a button', async () => {
  const user = userEvent.setup();
  const onSend = vi.fn();
  render(
    <Form onSend={onSend}>
      <DatePicker label="Field" name="it" defaultValue={october.start} />
    </Form>,
  );

  await user.type(field(), '{Enter}');

  expect(onSend.mock.calls).toEqual([[[['it', '2026-10-01']]]]);
});

describe('without a value', () => {
  test('DatePicker keeps the day that is picked, and can be emptied', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DatePicker
        label="Field"
        defaultValue={new Date(2026, 9, 2)}
        onChange={onChange}
      />,
    );

    await user.click(field());
    await user.click(
      screen.getByRole('gridcell', { name: 'Tuesday, October 20, 2026' }),
    );

    expect(field()).toHaveValue('2026-10-20');
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));

    await user.clear(field());
    await user.tab();

    expect(field()).toHaveValue('');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  test('TimePicker keeps the time that is picked, and can be emptied', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker label="Field" defaultValue="10:00" onChange={onChange} />,
    );

    await user.click(field());
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(field()).toHaveValue('10:00');

    await user.clear(field());
    await user.type(field(), '11:15{Enter}');

    expect(field()).toHaveValue('11:15');
    expect(onChange).toHaveBeenLastCalledWith('11:15');

    await user.click(field());
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(field()).toHaveValue('');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  // Older apps use `undefined` for no value yet, and can refuse a change.
  test.each([
    { Picker: DatePicker, text: '2026-10-02' },
    { Picker: TimePicker, text: '10:00' },
  ])(
    '$Picker.name with value={undefined} stays controlled',
    async ({ Picker, text }) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Picker label="Field" value={undefined} onChange={onChange} />);

      await user.type(field(), `${text}{Enter}`);

      expect(onChange).toHaveBeenCalledOnce();
      expect(field()).toHaveValue('');
    },
  );

  test('a wrapper can pass on both value and defaultValue', async () => {
    const user = userEvent.setup();
    render(
      <DatePicker
        label="Field"
        value={undefined}
        defaultValue={new Date(2026, 9, 2)}
      />,
    );

    expect(field()).toHaveValue('2026-10-02');

    await user.clear(field());
    await user.type(field(), '2026-10-03{Enter}');

    expect(field()).toHaveValue('2026-10-03');
  });
});

test('a controlled field sends the value of the app', async () => {
  const user = userEvent.setup();
  function Controlled() {
    const [date, setDate] = useState<Date | null>(null);
    return (
      <DatePicker label="Field" name="it" value={date} onChange={setDate} />
    );
  }
  render(
    <Form>
      <Controlled />
    </Form>,
  );

  await user.type(field(), '10/2/2026{Enter}');

  expect(sent()).toEqual([['it', '2026-10-02']]);
});

// The user can be in the next field when React loads, and no blur comes then.
describe('text typed before the page was hydrated', () => {
  const waitForTimers = () =>
    act(() => new Promise((resolve) => setTimeout(resolve, 10)));

  const newYear = new Date(2026, 0, 1);
  const cases = [
    {
      name: 'DatePicker',
      render: (onChange: () => void) => (
        <DatePicker label="Field" value={newYear} onChange={onChange} />
      ),
      text: '2026-04-03',
      before: '2026-01-01',
      change: new Date(2026, 3, 3),
    },
    {
      name: 'TimePicker',
      render: (onChange: () => void) => (
        <TimePicker label="Field" value="10:00" onChange={onChange} />
      ),
      text: '9:05',
      before: '10:00',
      change: '09:05',
    },
    {
      name: 'DateRangePicker',
      render: (onChange: () => void) => (
        <DateRangePicker
          label="Field"
          value={{ start: newYear, end: newYear }}
          onChange={onChange}
        />
      ),
      text: '2026-10-01 - 2026-10-05',
      before: '2026-01-01 – 2026-01-01',
      change: october,
    },
  ];

  test.each(cases)(
    '$name gives it to the app when focus has left the field',
    async ({ render: renderField, text, change }) => {
      const onChange = vi.fn();
      hydrate(renderField(onChange), () => {
        field().value = text;
      });
      await waitForTimers();

      expect(onChange.mock.calls).toEqual([[change]]);
    },
  );

  test.each(cases)(
    '$name waits for the blur when the user is still typing',
    async ({ render: renderField, text, change }) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      hydrate(renderField(onChange), () => {
        field().focus();
        field().value = text;
      });
      await waitForTimers();

      expect(field()).toHaveValue(text);
      expect(onChange).not.toHaveBeenCalled();

      await user.tab();

      expect(onChange.mock.calls).toEqual([[change]]);
    },
  );

  test.each(cases)(
    '$name throws it away when it can not be used',
    async ({ render: renderField, before }) => {
      const onChange = vi.fn();
      hydrate(renderField(onChange), () => {
        field().value = 'x';
      });
      await waitForTimers();

      expect(field()).toHaveValue(before);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  test.each([
    { name: 'an empty', start: null },
    { name: 'a filled in', start: newYear },
  ])(
    'the date and the time of $name DateTimePicker are one change',
    async ({ start }) => {
      const onChange = vi.fn();
      const onSend = vi.fn();
      function Controlled() {
        const [value, setValue] = useState<Date | null>(start);
        return (
          <form
            data-testid="form"
            onSubmit={(event) => {
              event.preventDefault();
              onSend(sent());
            }}
          >
            <DateTimePicker
              name="it"
              value={value}
              onChange={(next) => {
                onChange(next);
                setValue(next);
                formElement().requestSubmit();
              }}
            />
          </form>
        );
      }

      const part = (name: string) =>
        screen.getByRole<HTMLInputElement>('combobox', { name });
      hydrate(<Controlled />, () => {
        part('Date').value = '2026-04-03';
        part('Time').value = '9:05';
      });
      await waitForTimers();

      expect(onChange.mock.calls).toEqual([[new Date(2026, 3, 3, 9, 5)]]);
      expect(onSend.mock.calls).toEqual([[[['it', '2026-04-03T09:05']]]]);
      expect(part('Date')).toHaveValue('2026-04-03');
      expect(part('Time')).toHaveValue('09:05');
    },
  );

  test('a DateTimePicker leaves the time the user is typing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const part = (name: string) =>
      screen.getByRole<HTMLInputElement>('combobox', { name });

    function Controlled() {
      const [value, setValue] = useState<Date | null>(newYear);
      return (
        <DateTimePicker
          value={value}
          onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
        />
      );
    }
    hydrate(<Controlled />, () => {
      part('Date').value = '2026-04-03';
      part('Time').focus();
      part('Time').value = '9:0';
    });
    await waitForTimers();

    expect(part('Time')).toHaveValue('9:0');

    await user.keyboard('5');
    await user.tab();

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 3, 3, 9, 5));
  });
});

describe('numbers', () => {
  const nb = (children: ReactNode) => (
    <LocaleProvider locale="nb">
      <form data-testid="form" noValidate>
        {children}
      </form>
    </LocaleProvider>
  );

  const input = () => screen.getByLabelText<HTMLInputElement>('Amount');

  test('are sent in the same format in every locale', () => {
    render(
      nb(
        <>
          <NumberInput label="Price" name="price" defaultValue={1234.5} />
          <NumberInput name="small" defaultValue={1e-7} />
          <NumberInput name="empty" />
          <NumberInput name="text" defaultValue="5x" />
          <NumberInput name="lines" multiline defaultValue="2,5" />
          <NumberInput name="off" disabled defaultValue={1} />
          <Counter label="Weight" name="weight" defaultValue={2.5} />
          <Counter name="tiny" defaultValue={1e-7} />
          <Counter name="none" />
          <Counter name="offToo" disabled defaultValue={1} />
        </>,
      ),
    );

    expect(screen.getByLabelText('Price')).toHaveValue('1234,5');
    expect(screen.getByLabelText('Weight')).toHaveValue('2,5');
    expect(sent()).toEqual([
      ['price', '1234.5'],
      ['small', '0.0000001'],
      ['empty', ''],
      ['text', ''],
      ['lines', '2.5'],
      ['weight', '2.5'],
      ['tiny', '0.0000001'],
      ['none', ''],
    ]);
  });

  test('belong to the form named with form', () => {
    render(
      <>
        <form data-testid="form" id="other" />
        <NumberInput name="a" form="other" defaultValue={1} />
        <Counter name="b" form="other" defaultValue={2} />
      </>,
    );

    expect(sent()).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
  });

  const numberFields = [
    { name: 'NumberInput', Field: NumberInput },
    { name: 'Counter', Field: Counter },
  ] as { name: string; Field: ComponentType<Record<string, unknown>> }[];

  describe.each(numberFields)('$name', ({ Field }) => {
    test('a form that is read in onChange has the new number', async () => {
      const user = userEvent.setup();
      const inField = vi.fn();
      const inForm = vi.fn();
      render(
        <LocaleProvider locale="nb">
          <form data-testid="form" onChange={() => inForm(sent())}>
            <Field
              aria-label="Amount"
              name="amount"
              onChange={(event: { target: { name: string } }) =>
                inField(event.target.name, sent())
              }
            />
          </form>
        </LocaleProvider>,
      );

      await user.type(input(), '1,5');

      expect(inField).toHaveBeenLastCalledWith('amount', [['amount', '1.5']]);
      expect(inForm).toHaveBeenLastCalledWith([['amount', '1.5']]);
    });

    test('a number the app does not take is not sent', async () => {
      const user = userEvent.setup();
      render(nb(<Field aria-label="Amount" name="amount" value={1.5} />));

      // The second time, the field already has the refused text in its state.
      for (const key of ['7', '7']) {
        await user.type(input(), key);

        expect(input()).toHaveValue('1,5');
        expect(sent()).toEqual([['amount', '1.5']]);
      }
    });

    test.each([
      { typed: '2,5', shown: '2,5', value: '2.5' },
      { typed: '50', shown: '10', value: '10' },
    ])(
      '$typed typed before the page was hydrated is sent as $value',
      async ({ typed, shown, value }) => {
        const onChange = vi.fn();
        hydrate(
          nb(
            <Field
              aria-label="Amount"
              name="amount"
              defaultValue={1.5}
              max={10}
              onChange={(event: { target: { value: unknown } }) =>
                onChange(`${event.target.value}`)
              }
            />,
          ),
          () => {
            input().value = typed;
          },
        );
        await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

        expect(input()).toHaveValue(shown);
        expect(sent()).toEqual([['amount', value]]);
        expect(onChange).toHaveBeenLastCalledWith(value);
      },
    );
  });

  test('a Counter does not keep letters typed before the page was hydrated', async () => {
    const onChange = vi.fn();
    hydrate(
      nb(
        <Counter
          aria-label="Amount"
          name="amount"
          defaultValue={1.5}
          onChange={onChange}
        />,
      ),
      () => {
        input().value = 'x';
      },
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(input()).toHaveValue('1,5');
    expect(sent()).toEqual([['amount', '1.5']]);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a Counter has the number typed before the page was hydrated when it changes', () => {
    const counter = () => screen.getByLabelText<HTMLInputElement>('Field');
    const states: unknown[] = [];
    hydrate(
      <Form>
        <Counter
          label="Field"
          name="it"
          required
          onChange={() => {
            states.push([counter().value, counter().checkValidity(), sent()]);
          }}
        />
      </Form>,
      () => {
        counter().value = '23';
      },
    );

    expect(states).toEqual([['23', true, [['it', '23']]]]);
    expect(counter()).toHaveValue('23');
  });

  test('a Counter button the app does not follow sends the old number', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(nb(<Counter name="amount" value={2} onChange={onChange} />));

    await user.click(screen.getByRole('button', { name: /increase|øk/i }));

    expect(onChange).toHaveBeenCalledOnce();
    expect(sent()).toEqual([['amount', '2']]);
    expect(screen.getByRole('spinbutton')).toHaveValue('2');
  });

  test('a line break in the text is not taken for typing', async () => {
    const onChange = vi.fn();
    render(
      <NumberInput
        aria-label="Amount"
        defaultValue={'12\n'}
        onChange={onChange}
      />,
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(onChange).not.toHaveBeenCalled();
  });
});
