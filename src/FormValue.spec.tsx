// How the date and time fields send a fixed format in a form.
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { cloneElement, type ReactNode, useState } from 'react';
import { renderToString } from 'react-dom/server';

import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { LocaleProvider } from './LocaleProvider';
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
        submitFormat="iso"
        defaultValue={new Date(2026, 9, 2)}
      />
      <TimePicker
        aria-label="Time"
        name="time"
        submitFormat="iso"
        defaultValue="14:30"
      />
      <TimePicker
        name="seconds"
        submitFormat="iso"
        showSeconds
        value="09:05:07"
      />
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

test('sends the text in the field without a format', () => {
  render(
    <Form>
      <DatePicker name="date" defaultValue={new Date(2026, 9, 2)} />
      <TimePicker name="time" defaultValue="14:30" />
      <DateRangePicker name="dates" startName="from" defaultValue={october} />
    </Form>,
  );

  expect(sent()).toEqual([
    ['date', '10/02/2026'],
    ['time', '2:30 PM'],
    ['dates', '10/01/2026 – 10/05/2026'],
    ['from', '2026-10-01'],
  ]);
});

test('sends an empty text for a missing or invalid value', () => {
  render(
    <Form>
      <DatePicker name="none" submitFormat="iso" value={null} />
      <DatePicker name="invalid" submitFormat="iso" value={new Date('x')} />
      <TimePicker name="time" submitFormat="iso" value="25:00" />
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
      <DatePicker submitFormat="iso" value={october.start} />
      <DatePicker name="a" submitFormat="iso" disabled value={october.start} />
      <TimePicker name="b" submitFormat="iso" disabled value="10:00" />
      <DateRangePicker startName="c" endName="d" disabled value={october} />
      <fieldset disabled>
        <DatePicker name="e" submitFormat="iso" value={october.start} />
      </fieldset>
    </Form>,
  );

  expect(sent()).toEqual([]);
});

test('belongs to the form named with form', () => {
  render(
    <>
      <form data-testid="form" id="other" />
      <DatePicker
        name="date"
        form="other"
        submitFormat="iso"
        value={october.start}
      />
      <TimePicker name="time" form="other" submitFormat="iso" value="10:00" />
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
    element: <DatePicker label="Field" name="it" submitFormat="iso" required />,
    text: '10/2/2026',
    values: [['it', '2026-10-02']],
  },
  {
    name: 'TimePicker',
    element: <TimePicker label="Field" name="it" submitFormat="iso" required />,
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

test('Enter still sends a form without a button', async () => {
  const user = userEvent.setup();
  const onSend = vi.fn();
  render(
    <Form onSend={onSend}>
      <DatePicker
        label="Field"
        name="it"
        submitFormat="iso"
        defaultValue={october.start}
      />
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
      <DatePicker
        label="Field"
        name="it"
        submitFormat="iso"
        value={date}
        onChange={setDate}
      />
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
    'the date and the time of $name DateTimePicker are joined',
    async ({ start }) => {
      const onChange = vi.fn();
      function Controlled() {
        const [value, setValue] = useState<Date | null>(start);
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
      const part = (name: string) =>
        screen.getByRole<HTMLInputElement>('combobox', { name });
      hydrate(<Controlled />, () => {
        part('Date').value = '2026-04-03';
        part('Time').value = '9:05';
      });
      await waitForTimers();

      expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 3, 3, 9, 5));
      expect(part('Date')).toHaveValue('2026-04-03');
      expect(part('Time')).toHaveValue('09:05');
    },
  );
});
