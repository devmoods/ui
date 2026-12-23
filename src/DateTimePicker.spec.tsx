import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { nb } from 'date-fns/locale/nb';
import { type ReactNode, useState } from 'react';

import { DateTimePicker, type DateTimePickerProps } from './DateTimePicker';
import { LocaleProvider } from './LocaleProvider';

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const dateField = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Date' });
const timeField = () =>
  screen.getByRole<HTMLInputElement>('combobox', { name: 'Time' });
const clearButton = () =>
  screen.getByRole('button', { name: 'Clear date and time' });

/** Holds the value, like an app. */
function Field({
  start = null,
  onChange,
  children,
  ...props
}: Omit<DateTimePickerProps, 'value'> & {
  start?: Date | null;
  children?: ReactNode;
}) {
  const [value, setValue] = useState<Date | null>(start);
  return (
    <>
      <DateTimePicker
        label="Meeting"
        {...props}
        value={value}
        onChange={(next) => {
          onChange?.(next);
          setValue(next);
        }}
      />
      <button type="button" onClick={() => setValue(null)}>
        Reset
      </button>
      <button
        type="button"
        onClick={() => setValue(new Date(2027, 0, 2, 8, 15))}
      >
        Load
      </button>
      {children}
    </>
  );
}

/** Types a new text and leaves the field, which saves it or drops it. */
async function type(field: HTMLElement, text: string) {
  const user = userEvent.setup();
  await user.clear(field);
  await user.type(field, text);
  await user.tab();
}

test('is a group with one name, and shows the date and the time', () => {
  render(<Field start={new Date(2026, 9, 20, 14, 30)} />);
  const group = screen.getByRole('group', { name: 'Meeting' });

  expect(within(group).getByLabelText('Date')).toHaveValue('2026-10-20');
  expect(within(group).getByLabelText('Time')).toHaveValue('14:30');
});

test.each(['date first', 'time first'])(
  'gives one value when both parts are filled in, %s',
  async (order) => {
    const onChange = vi.fn();
    render(<Field onChange={onChange} />);

    const fill = [
      () => type(dateField(), '2026-10-20'),
      () => type(timeField(), '14:30'),
    ];
    if (order === 'time first') {
      fill.reverse();
    }
    await fill[0]();

    expect(onChange).not.toHaveBeenCalled();

    await fill[1]();

    expect(onChange.mock.calls).toEqual([[new Date(2026, 9, 20, 14, 30)]]);
    expect(dateField()).toHaveValue('2026-10-20');
    expect(timeField()).toHaveValue('14:30');
  },
);

test('picks a day in the calendar and keeps the time', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Field start={new Date(2026, 9, 20, 14, 30)} onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await user.click(await screen.findByRole('gridcell', { name: /October 22/ }));

  expect(onChange.mock.calls).toEqual([[new Date(2026, 9, 22, 14, 30)]]);
});

test('is null while one part is empty, and keeps the other part', async () => {
  const onChange = vi.fn();
  render(<Field start={new Date(2026, 9, 20, 14, 30)} onChange={onChange} />);

  await type(timeField(), ' ');

  expect(onChange.mock.calls).toEqual([[null]]);
  expect(dateField()).toHaveValue('2026-10-20');
  expect(timeField()).toHaveValue('');

  await type(timeField(), '9:05');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20, 9, 5));
});

test('the same moment is not a change, and keeps its seconds', async () => {
  const onChange = vi.fn();
  render(
    <Field start={new Date(2026, 9, 20, 14, 30, 45)} onChange={onChange} />,
  );

  await type(timeField(), '14:30');
  await type(dateField(), '2026-10-20');

  expect(onChange).not.toHaveBeenCalled();
});

test('shows the value of an app that does not take the change', async () => {
  const user = userEvent.setup();
  render(<DateTimePicker value={new Date(2026, 9, 20, 14, 30)} clearable />);

  await type(dateField(), ' ');
  await type(timeField(), '10:00');
  await user.click(clearButton());

  expect(dateField()).toHaveValue('2026-10-20');
  expect(timeField()).toHaveValue('14:30');
});

test('a value from the app replaces a half-filled field for good', async () => {
  const user = userEvent.setup();
  render(<Field />);
  await type(dateField(), '2026-10-20');

  await user.click(screen.getByText('Load'));

  expect(dateField()).toHaveValue('2027-01-02');
  expect(timeField()).toHaveValue('08:15');

  await user.click(screen.getByText('Reset'));

  expect(dateField()).toHaveValue('');
  expect(timeField()).toHaveValue('');
});

test('an Invalid Date shows empty fields', () => {
  render(
    <DateTimePicker
      name="at"
      value={new Date('bad')}
      min={new Date('bad')}
      max={new Date('bad')}
    />,
  );

  expect(dateField()).toHaveValue('');
  expect(timeField()).toHaveValue('');
});

describe('min and max', () => {
  const limits = {
    min: new Date(2026, 9, 20, 14, 30, 50),
    max: new Date(2026, 9, 22, 9, 0),
  };

  test('limit the time only on the first and the last day', async () => {
    const onChange = vi.fn();
    render(
      <Field
        {...limits}
        start={new Date(2026, 9, 20, 16, 0)}
        onChange={onChange}
      />,
    );

    await type(timeField(), '14:29');

    expect(timeField()).toHaveValue('16:00');
    expect(onChange).not.toHaveBeenCalled();

    // The seconds of `min` do not count.
    await type(timeField(), '14:30');

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20, 14, 30));

    await type(dateField(), '2026-10-21');
    await type(timeField(), '23:00');

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21, 23, 0));
  });

  test('refuse a day outside them', async () => {
    const onChange = vi.fn();
    render(<Field {...limits} onChange={onChange} />);
    await type(timeField(), '08:00');

    await type(dateField(), '2026-10-19');

    expect(dateField()).toHaveValue('');

    await type(dateField(), '2026-10-23');

    expect(dateField()).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each([
    ['2026-10-20', '08:00'],
    ['2026-10-22', '09:01'],
  ])(
    'empty a time that is not allowed on the new day %s',
    async (day, time) => {
      const onChange = vi.fn();
      const [hours, minutes] = time.split(':').map(Number);
      render(
        <Field
          {...limits}
          start={new Date(2026, 9, 21, hours, minutes)}
          onChange={onChange}
        />,
      );

      await type(dateField(), day);

      expect(onChange.mock.calls).toEqual([[null]]);
      expect(dateField()).toHaveValue(day);
      expect(timeField()).toHaveValue('');
    },
  );

  // Like an old appointment, when `min` is now.
  test.each([new Date(2026, 9, 19, 10, 0), new Date(2026, 9, 23, 10, 0)])(
    'empty a date outside them when the time is changed (%s)',
    async (start) => {
      const onChange = vi.fn();
      render(<Field {...limits} start={start} onChange={onChange} />);

      await type(timeField(), '16:00');

      expect(onChange.mock.calls).toEqual([[null]]);
      expect(dateField()).toHaveValue('');
      expect(timeField()).toHaveValue('16:00');
    },
  );

  test.each([
    // The last time with a step of 15 minutes is 23:45.
    { step: 900, min: new Date(2026, 9, 20, 23, 50), allowed: false },
    { step: 900, min: new Date(2026, 9, 20, 23, 45), allowed: true },
    { step: 7200, min: new Date(2026, 9, 20, 23, 1), allowed: false },
    { step: undefined, min: new Date(2026, 9, 20, 23, 59), allowed: true },
    { step: 0, min: new Date(2026, 9, 20, 23, 59), allowed: true },
  ])(
    'a day with no time left can not be picked (step $step)',
    async ({ step, min, allowed }) => {
      render(<Field step={step} min={min} />);

      await type(dateField(), '2026-10-20');

      expect(dateField()).toHaveValue(allowed ? '2026-10-20' : '');
    },
  );
});

describe('clearable', () => {
  test('empties both parts, and keeps focus on the button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Field
        clearable
        start={new Date(2026, 9, 20, 14, 30)}
        onChange={onChange}
      />,
    );

    await user.click(clearButton());

    expect(onChange.mock.calls).toEqual([[null]]);
    expect(dateField()).toHaveValue('');
    expect(timeField()).toHaveValue('');
    expect(clearButton()).toHaveFocus();
    expect(clearButton()).toHaveAttribute('aria-disabled', 'true');

    await user.click(clearButton());

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('empties a field with only a date', async () => {
    const user = userEvent.setup();
    render(<Field clearable />);
    await type(dateField(), '2026-10-20');

    expect(clearButton()).not.toHaveAttribute('aria-disabled');

    await user.click(clearButton());

    expect(dateField()).toHaveValue('');
  });

  test('drops typed text when the tap leaves focus in the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Field clearable onChange={onChange} />);
    await type(timeField(), '14:30');
    await user.type(dateField(), '2026-10-20');

    // Like in Safari, where a tap on a button does not move focus.
    act(() => clearButton().click());

    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(dateField()).toHaveValue('');
    expect(timeField()).toHaveValue('');
  });
});

describe('in a form', () => {
  const sent = () => [
    ...new FormData(screen.getByTestId<HTMLFormElement>('form')).entries(),
  ];

  test('sends the same text in every locale', () => {
    render(
      <LocaleProvider locale="en-US">
        <form data-testid="form">
          <DateTimePicker
            name="at"
            value={new Date(2026, 2, 4, 14, 5)}
            onChange={() => {}}
          />
          <DateTimePicker name="empty" value={null} onChange={() => {}} />
          <DateTimePicker name="off" disabled value={new Date()} />
        </form>
      </LocaleProvider>,
    );

    expect(screen.getAllByLabelText('Time')[0]).toHaveValue('2:05 PM');
    expect(sent()).toEqual([
      ['at', '2026-03-04T14:05'],
      ['empty', ''],
    ]);
  });

  test('is not valid with only a date or only a time', async () => {
    render(
      <form data-testid="form">
        <Field name="at" />
      </form>,
    );
    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(form.checkValidity()).toBe(true);

    await type(dateField(), '2026-10-20');

    expect(form.checkValidity()).toBe(false);
    expect(timeField().validity.valueMissing).toBe(true);
    expect(sent()).toEqual([['at', '']]);

    await type(timeField(), '10:00');

    expect(form.checkValidity()).toBe(true);
  });

  test('required asks for both parts', () => {
    render(<DateTimePicker required value={null} />);

    expect(dateField()).toBeRequired();
    expect(timeField()).toBeRequired();
  });

  test('a reset empties a half-filled field', async () => {
    render(
      <form data-testid="form">
        <Field />
      </form>,
    );
    await type(dateField(), '2026-10-20');

    act(() => screen.getByTestId<HTMLFormElement>('form').reset());

    await waitFor(() => expect(dateField()).toHaveValue(''));
  });
});

test('onFocus and onBlur are for the whole field', async () => {
  const user = userEvent.setup();
  const onFocus = vi.fn();
  const onBlur = vi.fn();
  render(
    <Field onFocus={onFocus} onBlur={onBlur}>
      <button type="button">Next</button>
    </Field>,
  );

  await user.click(dateField());
  await user.tab();

  expect(timeField()).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(1);
  expect(onBlur).not.toHaveBeenCalled();

  await user.click(screen.getByText('Next'));

  expect(onBlur).toHaveBeenCalledTimes(1);
});

test('follows its own locale, also in the names', () => {
  render(
    <DateTimePicker
      locale="nb-NO"
      value={new Date(2026, 9, 20, 14, 30)}
      onChange={() => {}}
    />,
  );

  expect(screen.getByLabelText('Dato')).toHaveValue('20.10.2026');
  expect(screen.getByLabelText('Klokkeslett')).toHaveValue('14:30');
});

test('follows a date-fns locale in both fields', () => {
  render(
    <LocaleProvider locale="en-US">
      <DateTimePicker locale={nb} value={new Date(2026, 9, 20, 14, 30)} />
    </LocaleProvider>,
  );

  expect(screen.getByLabelText('Dato')).toHaveValue('20.10.2026');
  expect(screen.getByLabelText('Klokkeslett')).toHaveValue('14:30');
});

test('takes focus on mount only when asked', () => {
  const onFocus = vi.fn();
  const { unmount } = render(<DateTimePicker onFocus={onFocus} />);

  expect(document.body).toHaveFocus();

  unmount();
  // oxlint-disable-next-line jsx-a11y/no-autofocus
  render(<DateTimePicker autoFocus onFocus={onFocus} />);

  expect(dateField()).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(1);
});

test('keeps a description from the app next to the hint', () => {
  render(
    <>
      <p id="more">From the app</p>
      <DateTimePicker aria-describedby="more" hint="Local time" />
    </>,
  );

  for (const field of [dateField(), timeField()]) {
    expect(field).toHaveAccessibleDescription('From the app Local time');
  }
});
