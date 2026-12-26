// An app can send its form from onChange, like a filter that sends itself.
// The browser checks and sends the form before the next render then, so the
// fields must have the new value already.
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactElement, type ReactNode } from 'react';

import { Counter } from './Counter';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { LocaleProvider } from './LocaleProvider';
import { Picker } from './Picker';
import { dayName } from './testDayName';
import { TimePicker } from './TimePicker';

type User = ReturnType<typeof userEvent.setup>;

const sent = vi.fn();
const invalid = vi.fn();
const formElement = () => screen.getByTestId<HTMLFormElement>('form');

// Once, as jsdom has no stop for a submit in a submit.
const sendForm = () =>
  vi.fn().mockImplementationOnce(() => formElement().requestSubmit());

function Form({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider locale="en-US">
      <form
        data-testid="form"
        onInvalid={invalid}
        onSubmit={(event) => {
          event.preventDefault();
          sent([...new FormData(event.currentTarget).values()].join(' '));
        }}
      >
        {children}
      </form>
    </LocaleProvider>
  );
}

const click = async (user: User, name: string | RegExp) =>
  user.click(await screen.findByRole('button', { name }));

const pickDay = async (user: User, date: string) =>
  user.click(await screen.findByRole('gridcell', { name: dayName(date) }));

const type = async (user: User, name: string, text: string) => {
  const field = screen.getByRole('combobox', { name });
  await user.clear(field);
  if (text) {
    await user.type(field, text);
  }
  await user.tab();
};

beforeEach(() => {
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    now: new Date(2026, 9, 15, 9, 5),
  });
  Element.prototype.scrollIntoView = vi.fn();
  // Without a size, Ariakit thinks that nothing can take focus.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
    new DOMRect(0, 0, 100, 20),
  ] as unknown as DOMRectList);
  sent.mockReset();
  invalid.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

interface Case {
  name: string;
  element: (onChange: () => void) => ReactElement;
  act: (user: User) => Promise<void>;
  value: string;
}

test.each<Case>([
  {
    name: 'DatePicker',
    element: (onChange) => (
      <DatePicker label="Day" name="it" required onChange={onChange} />
    ),
    act: async (user) => {
      await click(user, 'Choose date');
      await pickDay(user, 'Friday, October 2, 2026');
    },
    value: '2026-10-02',
  },
  {
    name: 'DateRangePicker',
    element: (onChange) => (
      <DateRangePicker
        label="Days"
        startName="from"
        endName="to"
        required
        onChange={onChange}
      />
    ),
    act: async (user) => {
      await click(user, 'Choose dates');
      await pickDay(user, 'Friday, October 2, 2026');
      await pickDay(user, 'Monday, October 5, 2026');
    },
    value: '2026-10-02 2026-10-05',
  },
  {
    name: 'TimePicker',
    element: (onChange) => (
      <TimePicker label="Time" name="it" required onChange={onChange} />
    ),
    act: async (user) => {
      await click(user, 'Choose time');
      await click(user, 'Now');
    },
    value: '09:05',
  },
  {
    name: 'DateTimePicker',
    element: (onChange) => (
      <DateTimePicker
        label="Start"
        name="it"
        required
        value={null}
        onChange={onChange}
      />
    ),
    act: async (user) => {
      await type(user, 'Time', '2:30 PM');
      await type(user, 'Date', '10/2/2026');
    },
    value: '2026-10-02T14:30',
  },
  {
    name: 'Counter',
    element: (onChange) => (
      <Counter
        aria-label="Guests"
        name="it"
        required
        defaultValue=""
        onChange={onChange}
      />
    ),
    act: (user) => click(user, 'Increase'),
    value: '1',
  },
  {
    name: 'Picker',
    element: (onChange) => (
      <Picker
        label="City"
        name="it"
        required
        options={[{ value: 'oslo', label: 'Oslo' }]}
        onChange={onChange}
      />
    ),
    act: async (user) => {
      await user.click(screen.getByRole('combobox'));
      await user.click(await screen.findByRole('option', { name: 'Oslo' }));
    },
    value: 'oslo',
  },
  {
    name: 'Picker with options from a server',
    element: (onChange) => (
      <Picker
        label="City"
        name="it"
        required
        options={() => Promise.resolve([{ value: 'oslo', label: 'Oslo' }])}
        onChange={onChange}
      />
    ),
    act: async (user) => {
      await user.click(screen.getByRole('combobox'));
      await user.click(await screen.findByRole('option', { name: 'Oslo' }));
    },
    value: 'oslo',
  },
])(
  'an empty required $name is sent with the first value',
  async ({ element, act, value }) => {
    const user = setup();
    const onChange = sendForm();
    render(<Form>{element(onChange)}</Form>);

    await act(user);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(invalid).not.toHaveBeenCalled();
    expect(sent.mock.calls).toEqual([[value]]);
  },
);

const day = new Date(2026, 9, 2, 14, 30);

test.each<Omit<Case, 'value'>>([
  {
    name: 'a required DatePicker',
    element: (onChange) => (
      <DatePicker
        label="Day"
        name="it"
        required
        defaultValue={day}
        onChange={onChange}
      />
    ),
    act: (user) => type(user, 'Day', ''),
  },
  {
    name: 'a required DateRangePicker',
    element: (onChange) => (
      <DateRangePicker
        label="Days"
        startName="from"
        required
        clearable
        defaultValue={{ start: day, end: day }}
        onChange={onChange}
      />
    ),
    act: (user) => type(user, 'Days', ''),
  },
  {
    name: 'a required TimePicker',
    element: (onChange) => (
      <TimePicker
        label="Time"
        name="it"
        required
        defaultValue="14:30"
        onChange={onChange}
      />
    ),
    act: (user) => type(user, 'Time', ''),
  },
  {
    // Half filled, so it is not sent, like in a native field.
    name: 'the time of an optional DateTimePicker',
    element: (onChange) => (
      <DateTimePicker label="Start" name="it" value={day} onChange={onChange} />
    ),
    act: (user) => type(user, 'Time', ''),
  },
])('the form is not sent when $name is emptied', async ({ element, act }) => {
  const user = setup();
  const onChange = sendForm();
  render(<Form>{element(onChange)}</Form>);

  await act(user);

  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  expect(invalid).toHaveBeenCalled();
  expect(sent).not.toHaveBeenCalled();
});

test('an optional DateTimePicker is sent empty when all of it is cleared', async () => {
  const user = setup();
  const onChange = sendForm();
  render(
    <Form>
      <DateTimePicker
        label="Start"
        name="it"
        clearable
        value={day}
        onChange={onChange}
      />
    </Form>,
  );

  await click(user, /^Clear/);

  expect(sent.mock.calls).toEqual([['']]);
});

describe('a change the app does not take', () => {
  const ignored = () => {};

  test('is taken back in a DatePicker and a TimePicker', async () => {
    const user = setup();
    render(
      <Form>
        <DatePicker label="Day" name="day" value={day} onChange={ignored} />
        <TimePicker label="Time" name="time" value="14:30" onChange={ignored} />
      </Form>,
    );

    await click(user, 'Choose date');
    await pickDay(user, 'Friday, October 9, 2026');
    await click(user, 'Choose time');
    await click(user, 'Now');

    expect(screen.getByRole('combobox', { name: 'Day' })).toHaveValue(
      '10/02/2026',
    );
    expect(screen.getByRole('combobox', { name: 'Time' })).toHaveValue(
      '2:30 PM',
    );
    expect([...new FormData(formElement()).values()]).toEqual([
      '2026-10-02',
      '14:30',
    ]);
  });

  test('is taken back in a DateTimePicker, which is not half filled then', async () => {
    const user = setup();
    render(
      <Form>
        <DateTimePicker
          label="Start"
          name="it"
          value={day}
          onChange={ignored}
        />
      </Form>,
    );
    const time = screen.getByRole<HTMLInputElement>('combobox', {
      name: 'Time',
    });

    await type(user, 'Time', '');

    expect(time).toHaveValue('2:30 PM');
    expect(time.required).toBe(false);
    expect(formElement().checkValidity()).toBe(true);
  });

  test('is taken back in a Picker', async () => {
    const user = setup();
    render(
      <Form>
        <Picker
          label="City"
          name="it"
          value="oslo"
          options={['Oslo', 'Bergen'].map((label) => ({
            value: label.toLowerCase(),
            label,
          }))}
          onChange={ignored}
        />
      </Form>,
    );

    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Bergen' }));

    await waitFor(() =>
      expect([...new FormData(formElement()).values()]).toEqual(['oslo']),
    );
  });
});
