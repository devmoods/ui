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

/** Moves focus into the open list of times, without a choice. */
async function pickHour(hour: string) {
  const hours = await screen.findByRole('listbox', { name: 'HH' });
  await userEvent.click(within(hours).getByRole('option', { name: hour }));
}

/** Moves focus into the open calendar, without a choice. */
async function showNextMonth() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Next month' }),
  );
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

  test('empty a day that was turned off when the time is changed', async () => {
    const onChange = vi.fn();
    const isDateDisabled = vi.fn((date: Date) => date.getDate() === 20);
    render(
      <Field
        isDateDisabled={isDateDisabled}
        start={new Date(2026, 9, 20, 10, 0)}
        onChange={onChange}
      />,
    );

    await type(timeField(), '11:15');

    expect(onChange.mock.calls).toEqual([[null]]);
    expect(isDateDisabled).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
    expect(dateField()).toHaveValue('');
    expect(timeField()).toHaveValue('11:15');
  });

  test('empty the day of a half-filled field that was turned off', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Field onChange={onChange} />);
    await type(dateField(), '2026-10-20');

    rerender(<Field onChange={onChange} isDateDisabled={() => true} />);
    await type(timeField(), '11:15');

    expect(onChange).not.toHaveBeenCalled();
    expect(dateField()).toHaveValue('');
    expect(timeField()).toHaveValue('11:15');
  });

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

  test.each([
    { from: 31, to: 44, allowed: false },
    { from: 31, to: 45, allowed: true },
    { from: 30, to: 44, allowed: true },
  ])(
    'a day needs a quarter hour from 14:$from to 14:$to',
    async ({ from, to, allowed }) => {
      const onChange = vi.fn();
      render(
        <Field
          step={900}
          min={new Date(2026, 9, 20, 14, from)}
          max={new Date(2026, 9, 20, 14, to)}
          onChange={onChange}
        />,
      );

      await type(dateField(), '2026-10-20');

      expect(dateField()).toHaveValue(allowed ? '2026-10-20' : '');

      await type(timeField(), '14:37');

      expect(onChange.mock.calls).toEqual(
        allowed ? [[new Date(2026, 9, 20, 14, to === 45 ? 45 : 30)]] : [],
      );
    },
  );

  test('a typed time is a step also when the day has none', async () => {
    const onChange = vi.fn();
    render(
      <Field
        step={900}
        min={new Date(2026, 9, 20, 14, 31)}
        max={new Date(2026, 9, 20, 14, 44)}
        start={new Date(2026, 9, 20, 14, 40)}
        onChange={onChange}
      />,
    );

    await type(timeField(), '14:36');

    expect(onChange.mock.calls).toEqual([[null]]);
    expect(dateField()).toHaveValue('');
    expect(timeField()).toHaveValue('14:30');
  });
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

  test.each(['a click', 'a click that does not move focus, like in Safari'])(
    'drops typed text without giving it to the app, with %s',
    async (how) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Field clearable onChange={onChange} />);
      await type(timeField(), '14:30');
      await user.type(dateField(), '2026-10-20');

      if (how === 'a click') {
        await user.click(clearButton());
      } else {
        act(() => clearButton().click());
      }

      expect(onChange).not.toHaveBeenCalled();
      expect(dateField()).toHaveValue('');
      expect(timeField()).toHaveValue('');
      expect(clearButton()).toHaveFocus();
    },
  );

  test('gives null once when a new time was typed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Field
        clearable
        start={new Date(2026, 9, 20, 14, 30)}
        onChange={onChange}
      />,
    );
    await user.clear(timeField());
    await user.type(timeField(), '17:00');

    await user.click(clearButton());

    expect(onChange.mock.calls).toEqual([[null]]);

    // The field takes a new value after it.
    await type(dateField(), '2026-10-21');
    await type(timeField(), '09:00');

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21, 9, 0));
  });

  describe('after a click in a popup', () => {
    const popups = [
      ['time', timeField, '17:00', () => pickHour('18')],
      ['date', dateField, '2026-10-21', showNextMonth],
    ] as const;

    test.each(popups)(
      'drops a typed %s, and gives only null',
      async (_part, field, text, clickInPopup) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(
          <Field
            clearable
            start={new Date(2026, 9, 20, 14, 30)}
            onChange={onChange}
          />,
        );

        await user.clear(field());
        await user.type(field(), text);
        await clickInPopup();
        await user.click(clearButton());

        expect(onChange.mock.calls).toEqual([[null]]);
        expect(dateField()).toHaveValue('');
        expect(timeField()).toHaveValue('');
        expect(clearButton()).toHaveFocus();
        await waitFor(() =>
          expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
        );
      },
    );

    test.each(popups)(
      'drops a typed %s in a half-filled field, and gives nothing',
      async (part, field, text, clickInPopup) => {
        const user = userEvent.setup();
        const onChange = vi.fn();
        render(<Field clearable onChange={onChange} />);
        if (part === 'time') {
          await type(dateField(), '2026-10-20');
        } else {
          await type(timeField(), '14:30');
        }

        await user.type(field(), text);
        await clickInPopup();
        await user.click(clearButton());

        expect(onChange).not.toHaveBeenCalled();
        expect(dateField()).toHaveValue('');
        expect(timeField()).toHaveValue('');
      },
    );
  });

  test('can be used as soon as there is typed text', async () => {
    const user = userEvent.setup();
    render(<Field clearable />);

    expect(clearButton()).toHaveAttribute('aria-disabled', 'true');

    await user.type(dateField(), '2026');

    expect(clearButton()).not.toHaveAttribute('aria-disabled');

    await user.keyboard('{Escape}');

    expect(dateField()).toHaveValue('');
    expect(clearButton()).toHaveAttribute('aria-disabled', 'true');

    await user.type(dateField(), '2026');
    await user.click(clearButton());

    expect(dateField()).toHaveValue('');
    expect(clearButton()).toHaveAttribute('aria-disabled', 'true');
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

  // Focus is still in the field, like when a keyboard shortcut sends the
  // form.
  describe('sent while the user types', () => {
    function Form({
      start,
      noValidate,
      onChange,
      onSend,
    }: {
      start?: Date;
      onChange?: () => void;
      noValidate?: boolean;
      onSend: (at: unknown) => void;
    }) {
      return (
        <form
          data-testid="form"
          noValidate={noValidate}
          onSubmit={(event) => {
            event.preventDefault();
            onSend(new FormData(event.currentTarget).get('at'));
          }}
        >
          <Field name="at" start={start} onChange={onChange} />
          <button type="submit">Save</button>
          <button type="submit" formNoValidate>
            Save draft
          </button>
        </form>
      );
    }

    const send = (submitter?: string) =>
      act(() =>
        screen
          .getByTestId<HTMLFormElement>('form')
          .requestSubmit(submitter ? screen.getByText(submitter) : undefined),
      );

    test('sends a new time', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form start={new Date(2026, 9, 20, 14, 30)} onSend={onSend} />);

      await user.clear(timeField());
      await user.type(timeField(), '17:00');
      send();

      expect(onSend.mock.calls).toEqual([['2026-10-20T17:00']]);
    });

    // Like pasted text and a shortcut that waited while the page was busy.
    // Without `act`, which would run the later tasks of React first.
    test('sends a new time right after it was typed', () => {
      const onSend = vi.fn();
      render(<Form start={new Date(2026, 9, 20, 14, 30)} onSend={onSend} />);
      const form = screen.getByTestId<HTMLFormElement>('form');
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )!.set!;
      // Not `vi.stubGlobal`: its cleanup also removes the mocks of setupTests.
      const actKey = 'IS_REACT_ACT_ENVIRONMENT';
      const isActEnvironment: unknown = Reflect.get(globalThis, actKey);
      Reflect.set(globalThis, actKey, false);

      try {
        for (const time of ['17:00', '18:00']) {
          setValue.call(timeField(), time);
          timeField().dispatchEvent(new Event('input', { bubbles: true }));
          form.requestSubmit();
        }
      } finally {
        Reflect.set(globalThis, actKey, isActEnvironment);
      }

      expect(onSend.mock.calls).toEqual([
        ['2026-10-20T17:00'],
        ['2026-10-20T18:00'],
      ]);
    });

    test('sends the last part of a new moment', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form onSend={onSend} />);

      await type(dateField(), '2026-10-20');
      await user.type(timeField(), '15:00');
      send();

      expect(onSend.mock.calls).toEqual([['2026-10-20T15:00']]);
    });

    test('has the new value when the app sends it from onChange', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      // Once, as jsdom has no stop for a submit in a submit.
      const onChange = vi.fn().mockImplementationOnce(() => send());
      render(
        <Form
          start={new Date(2026, 9, 20, 14, 30)}
          onChange={onChange}
          onSend={onSend}
        />,
      );

      await user.clear(timeField());
      await user.type(timeField(), '17:00');
      await user.tab();

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onSend.mock.calls).toEqual([['2026-10-20T17:00']]);
    });

    test('is not sent with only a date', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form onSend={onSend} />);

      await user.type(dateField(), '2026-10-20');
      send('Save');

      expect(onSend).not.toHaveBeenCalled();
      expect(timeField().validity.valueMissing).toBe(true);
    });

    test.each([
      { noValidate: true, submitter: 'Save' },
      { noValidate: false, submitter: 'Save draft' },
    ])(
      'is sent without a check when the app asks for that: $submitter',
      async ({ noValidate, submitter }) => {
        const user = userEvent.setup();
        const onSend = vi.fn();
        render(<Form noValidate={noValidate} onSend={onSend} />);

        await user.type(dateField(), '2026-10-20');
        send(submitter);

        expect(onSend.mock.calls).toEqual([['']]);
      },
    );

    test('keeps focus when there is nothing to save', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form start={new Date(2026, 9, 20, 14, 30)} onSend={onSend} />);

      await user.clear(timeField());
      await user.type(timeField(), '17:00{Enter}');
      send();

      expect(onSend.mock.calls).toEqual([['2026-10-20T17:00']]);
      expect(timeField()).toHaveFocus();
    });

    // Focus is in the popup then, and the field has not saved its text.
    test('sends a new time when focus is in the list of times', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form start={new Date(2026, 9, 20, 14, 30)} onSend={onSend} />);

      await user.clear(timeField());
      await user.type(timeField(), '17:00');
      await pickHour('18');
      send();

      expect(onSend.mock.calls).toEqual([['2026-10-20T17:00']]);
    });

    test('sends a new date when focus is in the calendar', async () => {
      const user = userEvent.setup();
      const onSend = vi.fn();
      render(<Form start={new Date(2026, 9, 20, 14, 30)} onSend={onSend} />);

      await user.clear(dateField());
      await user.type(dateField(), '2026-10-21');
      await showNextMonth();
      send();

      expect(onSend.mock.calls).toEqual([['2026-10-21T14:30']]);
    });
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

test('onFocus and onBlur are for the two fields together', async () => {
  const user = userEvent.setup();
  const onFocus = vi.fn();
  const onBlur = vi.fn();
  render(<Field clearable onFocus={onFocus} onBlur={onBlur} />);

  await user.tab();
  await user.tab();

  expect(timeField()).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(1);
  expect(onBlur).not.toHaveBeenCalled();

  // The button does not tell when it loses focus, so this is the way out.
  await user.tab();

  expect(clearButton()).toHaveFocus();
  expect(onBlur).toHaveBeenCalledTimes(1);

  await user.tab({ shift: true });

  expect(timeField()).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(2);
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
