import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { onTestFinished } from 'vitest';

import { type DateRange } from './Calendar';
import { parseShortDateRange } from './dateLocale';
import { DateRangePicker } from './DateRangePicker';
import { LocaleProvider } from './LocaleProvider';
import { Modal } from './Modal';
import { dayName } from './testDayName';
import { watchDialogEscape } from './testDialogEscape';

// Ariakit removes a closed popover after a frame. The days, as a Modal is
// a dialog too.
const waitForClose = () =>
  waitFor(() => expect(screen.queryByRole('grid')).toBeNull());

const october = { start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) };

const day = (name: string) =>
  screen.getByRole('gridcell', { name: dayName(name) });

function Controlled({
  onChange,
  initial = october,
  ...props
}: {
  onChange?: (value: DateRange | null) => void;
  initial?: DateRange | null;
  clearable?: boolean;
  minDate?: Date;
  maxDate?: Date;
  isDateDisabled?: (date: Date) => boolean;
}) {
  const [value, setValue] = useState<DateRange | null>(initial);
  return (
    <DateRangePicker
      label="Dates"
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

test('<DateRangePicker /> shows the range as the locale writes dates', () => {
  const { unmount } = render(
    <DateRangePicker label="Dates" value={october} onChange={() => {}} />,
  );

  expect(screen.getByLabelText('Dates')).toHaveValue('2026-10-17 – 2026-10-20');

  unmount();

  render(
    <DateRangePicker
      label="Datoer"
      value={october}
      onChange={() => {}}
      locale="nb-NO"
    />,
  );

  expect(screen.getByLabelText('Datoer')).toHaveValue(
    '17.10.2026 – 20.10.2026',
  );
  expect(screen.getByRole('button', { name: 'Velg datoer' })).toBeVisible();
});

test('<DateRangePicker /> shows a range with one end, and Invalid Dates as missing', () => {
  const { rerender } = render(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 9, 17), end: null }}
      onChange={() => {}}
    />,
  );
  const input = screen.getByLabelText('Dates');

  expect(input).toHaveValue('2026-10-17 –');

  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date('bad'), end: new Date(2026, 9, 20) }}
      onChange={() => {}}
    />,
  );

  expect(input).toHaveValue('– 2026-10-20');

  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date('bad'), end: null }}
      onChange={() => {}}
    />,
  );

  expect(input).toHaveValue('');
});

test('<DateRangePicker /> keeps focus in the input when clicked, so you can type', async () => {
  const user = userEvent.setup();
  render(<Controlled />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();
});

test('<DateRangePicker /> picks a start and an end day, and only then saves', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.click(day('Thursday, October 22, 2026'));

  // Waits for the end, and the field still shows the saved range.
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17 – 2026-10-20');

  await user.click(day('Monday, October 26, 2026'));

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 22),
    end: new Date(2026, 9, 26),
  });

  await waitForClose();

  expect(input).toHaveValue('2026-10-22 – 2026-10-26');

  await waitFor(() => expect(input).toHaveFocus());
});

test.each([
  [
    'Escape',
    async (user: ReturnType<typeof userEvent.setup>) =>
      user.keyboard('{Escape}'),
  ],
  [
    'a click outside',
    async (user: ReturnType<typeof userEvent.setup>) =>
      user.click(document.body),
  ],
  [
    'the calendar button',
    async (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('button', { name: 'Choose dates' })),
  ],
])(
  '<DateRangePicker /> keeps the saved range when %s closes it before the end is picked',
  async (_, close) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.click(day('Thursday, October 22, 2026'));
    await close(user);
    await waitForClose();

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('2026-10-17 – 2026-10-20');

    // The next open starts from the saved range, not the half one.
    await user.click(screen.getByRole('button', { name: 'Choose dates' }));

    expect(
      await screen.findByRole('gridcell', {
        name: dayName('Saturday, October 17, 2026'),
      }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(day('Thursday, October 22, 2026')).not.toHaveAttribute(
      'aria-selected',
      'true',
    );
  },
);

test('<DateRangePicker /> moves focus into the calendar on ArrowDown, and back after a pick', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.keyboard('{ArrowDown}');
  await waitFor(() => expect(day('Saturday, October 17, 2026')).toHaveFocus());
  await user.keyboard('{Enter}{ArrowRight}{ArrowRight}{Enter}');

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 17),
    end: new Date(2026, 9, 19),
  });

  await waitForClose();
  await waitFor(() => expect(input).toHaveFocus());
});

test('<DateRangePicker /> leaves focus alone when the days are tapped', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(screen.getByRole('button', { name: 'Choose dates' }));
  await user.pointer({
    keys: '[TouchA]',
    target: await screen.findByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  });
  await user.pointer({
    keys: '[TouchA]',
    target: day('Friday, October 23, 2026'),
  });

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 9, 20),
    end: new Date(2026, 9, 23),
  });

  await waitForClose();

  expect(input).not.toHaveFocus();
});

test('<DateRangePicker /> saves a typed range on Enter without sending the form', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onSubmit = vi.fn((event: Event) => event.preventDefault());
  render(
    <form onSubmit={(event) => onSubmit(event.nativeEvent)}>
      <Controlled onChange={onChange} />
    </form>,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-11-01 to 2026-11-05{Enter}');

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 10, 1),
    end: new Date(2026, 10, 5),
  });
  expect(input).toHaveValue('2026-11-01 – 2026-11-05');
  expect(onSubmit).not.toHaveBeenCalled();

  // Without typed text, Enter sends the form.
  await user.keyboard('{Enter}');

  expect(onSubmit).toHaveBeenCalled();
});

test('<DateRangePicker /> saves typed dates when the user leaves the field', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  // Dates in the wrong order are swapped.
  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-11-05 - 2026-11-01');
  await user.tab();

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 10, 1),
    end: new Date(2026, 10, 5),
  });

  // One date is a range of one day.
  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-12-24');
  await user.tab();

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 11, 24),
    end: new Date(2026, 11, 24),
  });

  // An empty field is no range.
  await user.click(input);
  await user.clear(input);
  await user.tab();

  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(input).toHaveValue('');
});

test('<DateRangePicker /> resets text that is not a range when the user leaves', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-11-01 - soon');
  await user.tab();

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17 – 2026-10-20');
});

test.each([
  ['before minDate', '2026-09-30 - 2026-10-05'],
  ['after maxDate', '2026-10-25 - 2026-11-02'],
  ['on a disabled day', '2026-10-13 - 2026-10-15'],
])(
  '<DateRangePicker /> rejects a typed range that ends %s',
  async (_, text) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Controlled
        onChange={onChange}
        // With a time, as only the day counts.
        minDate={new Date(2026, 9, 1, 15)}
        maxDate={new Date(2026, 9, 31, 9)}
        isDateDisabled={(date) => date.getDate() === 13}
      />,
    );
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.clear(input);
    await user.type(input, `${text}{Enter}`);

    expect(onChange).not.toHaveBeenCalled();

    await user.tab();

    expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  },
);

test('<DateRangePicker /> accepts a typed range on the days of minDate and maxDate', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <Controlled
      onChange={onChange}
      minDate={new Date(2026, 9, 1, 15)}
      maxDate={new Date(2026, 9, 31, 9)}
    />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-10-01 - 2026-10-31{Enter}');

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 9, 1),
    end: new Date(2026, 9, 31),
  });
});

test('<DateRangePicker /> uses a custom format and parser', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const formatRange = (range: DateRange | null) =>
    range?.start && range.end
      ? `${range.start.getDate()}..${range.end.getDate()}`
      : '';

  // Days in October 2026. A bad end gives an Invalid Date.
  const parseInput = (text: string) => {
    const [start, end] = text.split('..').map(Number);
    return {
      start: new Date(2026, 9, start),
      end: end ? new Date(2026, 9, end) : new Date('bad'),
    };
  };
  render(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={onChange}
      formatRange={formatRange}
      parseInput={parseInput}
    />,
  );
  const input = screen.getByLabelText('Dates');

  expect(input).toHaveValue('17..20');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '3..x{Enter}');

  expect(onChange).not.toHaveBeenCalled();

  await user.clear(input);
  await user.type(input, '8..3{Enter}');

  // An end before the start is not a range.
  expect(onChange).not.toHaveBeenCalled();

  await user.clear(input);
  await user.type(input, '3..8{Enter}');

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 9, 3),
    end: new Date(2026, 9, 8),
  });
});

test('<DateRangePicker defaultValue /> keeps its own range', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DateRangePicker
      label="Dates"
      defaultValue={october}
      onChange={onChange}
    />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.click(day('Sunday, October 4, 2026'));
  await user.click(day('Wednesday, October 7, 2026'));

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 9, 4),
    end: new Date(2026, 9, 7),
  });
  expect(input).toHaveValue('2026-10-04 – 2026-10-07');
});

test('<DateRangePicker /> without value or defaultValue starts empty', async () => {
  const user = userEvent.setup();
  render(<DateRangePicker label="Dates" />);
  const input = screen.getByLabelText('Dates');

  expect(input).toHaveValue('');

  await user.type(input, '2026-10-04 - 2026-10-07{Enter}');

  expect(input).toHaveValue('2026-10-04 – 2026-10-07');
});

test('<DateRangePicker clearable /> clears the range and gives focus to the field', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} clearable />);
  const input = screen.getByLabelText('Dates');

  await user.click(screen.getByRole('button', { name: 'Clear dates' }));

  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  expect(input).toHaveValue('');
  expect(input).toHaveFocus();
  // Focus came back without opening the calendar.
  expect(screen.queryByRole('dialog')).toBeNull();
  // Nothing to clear.
  expect(screen.queryByRole('button', { name: 'Clear dates' })).toBeNull();
});

test('<DateRangePicker clearable /> leaves focus alone when the clear button is tapped', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} clearable />);

  await user.pointer({
    keys: '[TouchA]',
    target: screen.getByRole('button', { name: 'Clear dates' }),
  });

  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  expect(screen.getByLabelText('Dates')).not.toHaveFocus();
});

test('<DateRangePicker clearable /> also throws away a half range and typed text', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} clearable />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  await user.click(day('Thursday, October 22, 2026'));
  await user.click(screen.getByRole('button', { name: 'Clear dates' }));

  await waitForClose();

  expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
  expect(input).toHaveValue('');
});

test.each([['disabled'], ['readOnly']])(
  '<DateRangePicker clearable %s /> has no clear button',
  (prop) => {
    render(
      <DateRangePicker
        label="Dates"
        value={october}
        onChange={() => {}}
        clearable
        {...{ [prop]: true }}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Clear dates' })).toBeNull();
  },
);

test('<DateRangePicker /> shows a new value from outside over typed text', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={() => {}} />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 0, 1), end: new Date(2026, 0, 2) }}
      onChange={() => {}}
    />,
  );

  expect(input).toHaveValue('2026-01-01 – 2026-01-02');
});

test('<DateRangePicker /> keeps typed text when the parent gives a new object with the same days', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={() => {}} />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) }}
      onChange={() => {}}
    />,
  );

  expect(input).toHaveValue('2026-10-17 – 2026-10-20x');
});

test('<DateRangePicker /> in a Modal: Escape closes the calendar and throws away typed text, then closes the Modal', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  render(
    <Modal title="Report" onDismiss={onDismiss}>
      <DateRangePicker label="Dates" value={october} onChange={() => {}} />
    </Modal>,
  );
  const input = await screen.findByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  await user.keyboard('{Escape}');
  await waitForClose();

  expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  expect(input).toHaveFocus();
  expect(onDismiss).not.toHaveBeenCalled();

  // Typed text with the calendar closed is thrown away first.
  await user.keyboard('x{Escape}');

  expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  expect(onDismiss).not.toHaveBeenCalled();

  // With nothing to close or throw away, Escape closes the Modal.
  await user.keyboard('{Escape}');

  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('<DateRangePicker /> saves typed text when the calendar closes after focus moved into it', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-11-01 - 2026-11-05');
  // A press in the calendar moves focus into it, and keeps the text.
  await user.click(screen.getByRole('button', { name: 'Next month' }));

  expect(onChange).not.toHaveBeenCalled();

  await user.click(document.body);

  await waitForClose();

  expect(onChange).toHaveBeenLastCalledWith({
    start: new Date(2026, 10, 1),
    end: new Date(2026, 10, 5),
  });
});

test('<DateRangePicker /> throws away typed text on Escape after a press in the calendar', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '2026-11-01 - 2026-11-05');
  await user.click(screen.getByRole('button', { name: 'Next month' }));
  await user.keyboard('{Escape}');

  await waitForClose();

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  expect(input).toHaveFocus();
});

test('<DateRangePicker /> ignores Enter, Escape and ArrowDown during IME composition', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();
  // Not user.type, as its click would open the calendar.
  await user.keyboard('{Control>}a{/Control}2026');

  fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
  fireEvent.keyDown(input, { key: 'ArrowDown', keyCode: 229 });

  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });

  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });

  expect(input).toHaveValue('2026');

  // Also in the calendar.
  await user.click(screen.getByRole('button', { name: 'Choose dates' }));
  await waitFor(() => expect(day('Saturday, October 17, 2026')).toHaveFocus());
  fireEvent.keyDown(document.activeElement!, {
    key: 'Escape',
    isComposing: true,
  });

  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('<DateRangePicker /> onClick with preventDefault keeps the calendar closed', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  );
  render(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={() => {}}
      onClick={onClick}
      onFocus={() => {}}
    />,
  );
  const input = screen.getByLabelText('Dates');
  // Opened by the focus, and closed again.
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();

  await user.click(input);

  expect(onClick).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('<DateRangePicker locale /> keeps the texts set on a LocaleProvider', () => {
  render(
    <LocaleProvider
      locale="en-GB"
      texts={{
        'dateRangePicker.choose': 'Pick',
        'dateRangePicker.clear': 'Empty',
      }}
    >
      <DateRangePicker
        label="Datoer"
        value={october}
        onChange={() => {}}
        locale="nb-NO"
        clearable
      />
    </LocaleProvider>,
  );

  expect(screen.getByRole('button', { name: 'Pick' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Empty' })).toBeInTheDocument();
});

test('<DateRangePicker /> names the calendar with aria-label', async () => {
  const user = userEvent.setup();
  render(
    <DateRangePicker aria-label="Stay" value={october} onChange={() => {}} />,
  );

  await user.click(screen.getByLabelText('Stay', { selector: 'input' }));

  expect(await screen.findByRole('group', { name: 'Stay' })).toBeVisible();
});

describe('<DateRangePicker /> in a fieldset that is disabled while it is open', () => {
  const renderOpen = async () => {
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <DateRangePicker
          label="Dates"
          defaultValue={october}
          onChange={onChange}
          clearable
        />
      </fieldset>,
    );
    await userEvent.click(screen.getByLabelText('Dates'));
    const fieldset = screen.getByTestId<HTMLFieldSetElement>('fieldset');
    return { onChange, fieldset };
  };

  test('closes the calendar', async () => {
    const { fieldset } = await renderOpen();
    act(() => {
      fieldset.disabled = true;
    });
    await waitForClose();
  });

  test('does not change the value with a pick or the clear button', async () => {
    const { onChange, fieldset } = await renderOpen();
    const start = day('Tuesday, October 20, 2026');
    const end = day('Friday, October 23, 2026');
    fireEvent.click(start);
    // Before the calendar sees it and closes.
    act(() => {
      fieldset.disabled = true;
      fireEvent.click(end);
    });
    await waitForClose();
    fireEvent.click(screen.getByRole('button', { name: 'Clear dates' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Dates')).toHaveValue(
      '2026-10-17 – 2026-10-20',
    );
  });
});

test('<DateRangePicker /> throws away typed text when it turns read-only', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={onChange} />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  rerender(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={onChange}
      readOnly
    />,
  );

  await waitForClose();

  expect(input).toHaveValue('2026-10-17 – 2026-10-20');
});

describe('parseShortDateRange', () => {
  test.each([
    ['1.10.2026 – 5.10.2026', 'nb-NO', [1, 5]],
    ['1.10.2026-5.10.2026', 'nb-NO', [1, 5]],
    ['2026-10-01-2026-10-05', undefined, [1, 5]],
    ['2026-10-01 to 2026-10-05', 'en-US', [1, 5]],
    ['10/5/2026 - 10/1/2026', 'en-US', [1, 5]],
    ['3.10.2026', 'nb-NO', [3, 3]],
    ['3.10.2026 –', 'nb-NO', [3, 3]],
  ])('reads %s in %s', (text, locale, [start, end]) => {
    expect(parseShortDateRange(text, locale)).toEqual({
      start: new Date(2026, 9, start),
      end: new Date(2026, 9, end),
    });
  });

  test.each([
    ['', 'nb-NO'],
    ['1.10', 'nb-NO'],
    ['1.10.2026 – 5.10', 'nb-NO'],
    ['31.2.2026 – 5.10.2026', 'nb-NO'],
    ['1.10.2026 – 31.2.2026', 'nb-NO'],
    ['3.10.2026 soon', 'nb-NO'],
  ])('gives null for %s', (text, locale) => {
    expect(parseShortDateRange(text, locale)).toBeNull();
  });
});

test('<DateRangePicker /> starts a new range when the start day is no longer allowed', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={onChange} />,
  );

  await user.click(screen.getByLabelText('Dates'));
  await user.click(day('Thursday, October 22, 2026'));
  rerender(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={onChange}
      minDate={new Date(2026, 9, 23)}
    />,
  );
  await user.click(day('Saturday, October 24, 2026'));

  expect(onChange).not.toHaveBeenCalled();

  await user.click(day('Tuesday, October 27, 2026'));

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 24),
    end: new Date(2026, 9, 27),
  });
});

test('<DateRangePicker /> does not use a start from value that is disabled', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 9, 13), end: null }}
      onChange={onChange}
      isDateDisabled={(date) => date.getDate() === 13}
    />,
  );

  await user.click(screen.getByLabelText('Dates'));
  await user.click(day('Thursday, October 15, 2026'));

  expect(onChange).not.toHaveBeenCalled();

  await user.click(day('Saturday, October 17, 2026'));

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 15),
    end: new Date(2026, 9, 17),
  });
});

test.each([
  ['a typed date', '2026-10-25'],
  ['an empty field', ''],
])(
  '<DateRangePicker clearable /> clears once, and does not save %s first',
  async (_, text) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} clearable />);
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.clear(input);
    if (text) {
      await user.keyboard(text);
    }
    await user.click(screen.getByRole('button', { name: 'Clear dates' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();

    await waitForClose();
  },
);

test('<DateRangePicker clearable /> keeps typed text after a press on clear that is let go elsewhere', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} clearable />);
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.keyboard('2026-10-25');
  await user.pointer([
    {
      keys: '[MouseLeft>]',
      target: screen.getByRole('button', { name: 'Clear dates' }),
    },
    { target: document.body },
    { keys: '[/MouseLeft]' },
  ]);

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-25');
  expect(input).toHaveFocus();
});

test('<DateRangePicker /> ends a half range on a form reset', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <form data-testid="form">
      <DateRangePicker
        label="Dates"
        defaultValue={october}
        onChange={onChange}
      />
    </form>,
  );

  await user.click(screen.getByLabelText('Dates'));
  await user.click(day('Thursday, October 22, 2026'));
  act(() => screen.getByTestId<HTMLFormElement>('form').reset());
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  await user.click(day('Saturday, October 24, 2026'));

  expect(onChange).not.toHaveBeenCalled();
  expect(day('Saturday, October 24, 2026')).toHaveAccessibleName(/range start/);
});

test('<DateRangePicker /> ends a half range when the parent sets other days, but not the same days again', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={onChange} />,
  );

  await user.click(screen.getByLabelText('Dates'));
  await user.click(day('Thursday, October 22, 2026'));
  // The same days in a new object keep the start day.
  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) }}
      onChange={onChange}
    />,
  );

  expect(day('Thursday, October 22, 2026')).toHaveAccessibleName(/range start/);

  // Other days in the same month, so the calendar stays on October.
  rerender(
    <DateRangePicker
      label="Dates"
      value={{ start: new Date(2026, 9, 1), end: new Date(2026, 9, 3) }}
      onChange={onChange}
    />,
  );
  await user.click(day('Saturday, October 24, 2026'));

  expect(onChange).not.toHaveBeenCalled();
});

test("<DateRangePicker /> gives a custom parser's dates as whole days", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const disabled = new Date(2026, 9, 22).getTime();
  // Noon on the days, in October 2026.
  const parseInput = (text: string) => {
    const [start, end] = text.split('..').map(Number);
    return {
      start: new Date(2026, 9, start, 12),
      end: new Date(2026, 9, end, 12),
    };
  };
  render(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={onChange}
      parseInput={parseInput}
      isDateDisabled={(date) => date.getTime() === disabled}
    />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.clear(input);
  await user.type(input, '22..24{Enter}');

  expect(onChange).not.toHaveBeenCalled();

  await user.clear(input);
  await user.type(input, '23..24{Enter}');

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 23),
    end: new Date(2026, 9, 24),
  });
});

test('<DateRangePicker /> onKeyDown can keep the calendar and typed text on Escape', async () => {
  const user = userEvent.setup();
  render(
    <DateRangePicker
      label="Dates"
      value={october}
      onChange={() => {}}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
        }
      }}
    />,
  );
  const input = screen.getByLabelText('Dates');

  await user.click(input);
  await user.type(input, 'x');
  await user.keyboard('{Escape}');
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveValue('2026-10-17 – 2026-10-20x');
});

test('<DateRangePicker /> in a native <dialog>: each Escape closes one', async () => {
  const user = userEvent.setup();
  render(
    <dialog open data-testid="native">
      <DateRangePicker label="Dates" value={october} onChange={() => {}} />
    </dialog>,
  );
  const native = watchDialogEscape(screen.getByTestId('native'));
  const input = screen.getByLabelText('Dates');

  // In the calendar.
  await user.click(screen.getByRole('button', { name: 'Choose dates' }));
  await waitFor(() => expect(day('Saturday, October 17, 2026')).toHaveFocus());
  await user.keyboard('{Escape}');

  expect(input).toHaveFocus();

  await waitForClose();

  expect(native.closed).toEqual([false]);

  // In the input, with the calendar open.
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();

  expect(native.closed).toEqual([false, false]);

  await user.keyboard('{Escape}');

  expect(native.closed).toEqual([false, false, true]);
});

test('<DateRangePicker /> does not move or pick days with keys of an input method', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Controlled onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: 'Choose dates' }));
  const start = day('Saturday, October 17, 2026');
  await waitFor(() => expect(start).toHaveFocus());
  for (const key of ['ArrowDown', 'Enter', 'Enter']) {
    fireEvent.keyDown(start, { key, isComposing: true });
    fireEvent.keyDown(start, { key, keyCode: 229 });
  }

  expect(start).toHaveFocus();
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test.each([
  ['the label', { label: 'Stay' }, 'Stay'],
  ['aria-label', { 'aria-label': 'Trip' }, 'Trip'],
  [
    'the text of the locale',
    { label: <b>Stay</b>, locale: 'nb-NO' },
    'Velg datoer',
  ],
])('<DateRangePicker /> names the popup with %s', async (_, props, name) => {
  const user = userEvent.setup();
  render(<DateRangePicker {...props} value={october} onChange={() => {}} />);

  await user.click(screen.getByRole('combobox'));

  expect(await screen.findByRole('dialog', { name })).toBeVisible();
});

// Errors from handlers go to the window, like in a browser. Kept out of the
// test output, and counted.
function catchWindowErrors() {
  const errors: unknown[] = [];
  const listener = (event: ErrorEvent) => {
    event.preventDefault();
    errors.push(event.error);
  };
  window.addEventListener('error', listener);
  onTestFinished(() => window.removeEventListener('error', listener));
  return errors;
}

test.each([
  ['in the shown month', '2026-10-25', 'Sunday, October 25, 2026'],
  ['in another month', '2026-11-25', 'Wednesday, November 25, 2026'],
])(
  '<DateRangePicker /> saves a typed range before ArrowDown moves focus to its day, %s',
  async (_, text, name) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.clear(input);
    await user.keyboard(`${text}{ArrowDown}`);

    expect(onChange).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(day(name)).toHaveFocus());

    expect(day(name)).toHaveAttribute('tabindex', '0');

    // Enter picks the focused day as the new start.
    await user.keyboard('{Enter}');

    expect(day(name)).toHaveAccessibleName(/range start/);
    expect(onChange).toHaveBeenCalledTimes(1);
  },
);

test.each([
  ['stopPropagation', false],
  ['preventDefault', true],
])(
  '<DateRangePicker /> in a native <dialog>: Escape after an onKeyDown with %s',
  async (_, prevent) => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <DateRangePicker
          label="Dates"
          value={october}
          onChange={() => {}}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              if (prevent) {
                event.preventDefault();
              }
            }
          }}
        />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.keyboard('{Escape}');
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    // Only the calendar closes, or nothing when the user prevented it.
    expect(native.closed).toEqual([false]);
    expect(input).toHaveAttribute('aria-expanded', String(prevent));
  },
);

test.each([
  ['after a start day was picked', 'Thursday, October 22, 2026'],
  ['after the month was changed', null],
])(
  '<DateRangePicker /> Tab after typing goes on to the next field, %s',
  async (_, startDay) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <Controlled onChange={onChange} />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    if (startDay) {
      await user.click(day(startDay));
    } else {
      await user.click(screen.getByRole('button', { name: 'Next month' }));
    }
    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-25');
    await user.tab();

    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      start: new Date(2026, 10, 25),
      end: new Date(2026, 10, 25),
    });

    await waitForClose();

    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  },
);

test('<DateRangePicker /> keeps the start day when the parent gives the same days at another time', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <DateRangePicker label="Dates" value={october} onChange={onChange} />,
  );

  await user.click(screen.getByLabelText('Dates'));
  await user.click(day('Thursday, October 22, 2026'));
  rerender(
    <DateRangePicker
      label="Dates"
      value={{
        start: new Date(2026, 9, 17, 12),
        end: new Date(2026, 9, 20, 12),
      }}
      onChange={onChange}
    />,
  );
  await user.click(day('Saturday, October 24, 2026'));

  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    start: new Date(2026, 9, 22),
    end: new Date(2026, 9, 24),
  });
});

test.each([['Enter'], ['ArrowDown']])(
  '<DateRangePicker /> %s does nothing when onKeyDown disables the fieldset',
  async (key) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <DateRangePicker
          label="Dates"
          value={october}
          onChange={onChange}
          onKeyDown={(event) => {
            if (event.key === key) {
              screen.getByTestId<HTMLFieldSetElement>('fieldset').disabled =
                true;
            }
          }}
        />
      </fieldset>,
    );
    const input = screen.getByLabelText('Dates');

    await user.click(input);
    await user.keyboard('{Escape}');
    await waitForClose();
    await user.keyboard('{Control>}a{/Control}2026-11-01 - 2026-11-05');
    fireEvent.keyDown(input, { key });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  },
);

describe('<DateRangePicker /> with an onChange that throws', () => {
  const renderThrowing = () => {
    const errors = catchWindowErrors();
    const onChange = vi.fn(() => {
      throw new Error('Not saved');
    });
    render(
      <DateRangePicker label="Dates" value={october} onChange={onChange} />,
    );
    return { errors, onChange, input: screen.getByLabelText('Dates') };
  };

  test('Enter and then Tab try to save the typed range once', async () => {
    const user = userEvent.setup();
    const { errors, onChange, input } = renderThrowing();

    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-01 - 2026-11-05{Enter}');
    await user.tab();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);
    expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  });

  test('a click outside closes the calendar, and the field shows the value', async () => {
    const user = userEvent.setup();
    const { errors, onChange, input } = renderThrowing();

    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-01 - 2026-11-05');
    // A press in the calendar leaves the text to be saved on close.
    await user.click(day('Thursday, October 22, 2026'));
    await user.click(document.body);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);

    await waitForClose();

    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('2026-10-17 – 2026-10-20');
  });
});

test('an uncontrolled range shows the default during a reset blur', async () => {
  const user = userEvent.setup();
  render(
    <form data-testid="form">
      <DateRangePicker
        label="Dates"
        startName="from"
        endName="to"
        defaultValue={october}
      />
      <button type="button">Next</button>
    </form>,
  );
  const field = screen.getByLabelText('Dates');
  const form = screen.getByTestId<HTMLFormElement>('form');
  const dates = () => [...new FormData(form).values()].join(' ');
  const before = dates();
  await user.clear(field);
  await user.keyboard('2026-01-01 - 2026-01-05{Enter}');

  expect(dates()).not.toBe(before);

  await user.clear(field);
  await user.keyboard('2026-02-01 - 2026-02-05');
  act(() => {
    form.reset();
    screen.getByText('Next').focus();
  });

  expect(dates()).toBe(before);

  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

  expect(dates()).toBe(before);
});

// Focus stays in the field, so no blur ends the press.
describe.each([
  ['a finger scrolled the days', true],
  ['a press that did not move focus', false],
])('<DateRangePicker /> after %s', (_, canceled) => {
  const renderPressed = async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <DateRangePicker
          label="Date"
          defaultValue={october}
          onChange={onChange}
        />
        <input aria-label="Note" />
      </>,
    );
    const input = screen.getByLabelText('Date');
    await user.click(input);
    const grid = screen.getByRole('grid');
    fireEvent.pointerDown(grid, { pointerType: 'touch' });

    if (canceled) {
      fireEvent.pointerCancel(grid, { pointerType: 'touch' });
    }

    return { user, onChange, input };
  };

  test.each(['Tab', 'a click'])('%s saves typed text', async (leave) => {
    const { user, onChange, input } = await renderPressed();
    await user.clear(input);
    await user.keyboard('2026-11-05 – 2026-11-07');

    if (leave === 'Tab') {
      await user.tab();
    } else {
      await user.click(screen.getByLabelText('Note'));
    }

    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 5),
      end: new Date(2026, 10, 7),
    });
  });

  test('text typed after Escape is saved when focus leaves the field', async () => {
    const { user, onChange, input } = await renderPressed();
    await user.keyboard('{Escape}');
    await waitForClose();
    await user.clear(input);
    await user.keyboard('2026-11-05 – 2026-11-07');

    expect(screen.queryByRole('grid')).toBeNull();

    await user.click(screen.getByLabelText('Note'));

    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 5),
      end: new Date(2026, 10, 7),
    });
  });
});

// The browser blurs the field when the user goes to another tab or app, and
// focuses it again on the way back. It is the active element all the time.
test('<DateRangePicker /> does not open when the user comes back to the tab', async () => {
  const user = userEvent.setup();
  render(
    <DateRangePicker label="Date" defaultValue={october} onChange={() => {}} />,
  );
  const input = screen.getByLabelText('Date');
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();

  fireEvent.blur(input);
  fireEvent.focus(input);

  expect(input).toHaveFocus();
  expect(input).toHaveAttribute('aria-expanded', 'false');

  // Focus that the user moves there opens it, as before.
  await user.tab();
  await user.tab({ shift: true });

  expect(input).toHaveAttribute('aria-expanded', 'true');
});

describe('<DateRangePicker /> Tab in the calendar', () => {
  const renderOpen = async (props = {}) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <input aria-label="Before" />
        <DateRangePicker
          label="Date"
          defaultValue={october}
          onChange={onChange}
          {...props}
        />
        <input aria-label="Note" />
      </>,
    );
    const input = screen.getByLabelText('Date');
    await user.click(input);
    return { user, onChange, input };
  };

  test('from a day closes it and saves typed text, and the next Tab goes on', async () => {
    const { user, onChange, input } = await renderOpen();
    await user.clear(input);
    await user.keyboard('2026-11-05 – 2026-11-07{ArrowDown}');
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('role', 'gridcell'),
    );

    await user.tab();

    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenLastCalledWith({
      start: new Date(2026, 10, 5),
      end: new Date(2026, 10, 7),
    });

    await user.tab();

    expect(screen.getByLabelText('Note')).toHaveFocus();
  });

  test('with Shift from the first button goes to the field', async () => {
    const { user, input } = await renderOpen();
    act(() => screen.getByRole('button', { name: 'Previous month' }).focus());

    await user.tab({ shift: true });

    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'true');

    await user.tab({ shift: true });

    expect(screen.getByLabelText('Before')).toHaveFocus();
  });

  test('from the last button closes it when no day can be picked', async () => {
    const { user, input } = await renderOpen({ isDateDisabled: () => true });
    act(() => screen.getByRole('button', { name: 'Next month' }).focus());

    await user.tab();

    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  test('moves between the buttons and the days as before', async () => {
    const { user } = await renderOpen();
    act(() => screen.getByRole('button', { name: 'Previous month' }).focus());

    await user.tab();

    expect(screen.getByRole('button', { name: 'Next month' })).toHaveFocus();

    await user.tab();

    expect(document.activeElement).toHaveAttribute('role', 'gridcell');
  });
});

test('<DateRangePicker /> keeps the range when typed text is changed back', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  // Without an end, the same text would be read as a range of one day.
  render(
    <Controlled
      initial={{ start: october.start, end: null }}
      onChange={onChange}
    />,
  );

  await user.type(screen.getByLabelText('Dates'), 'x{Backspace}');
  await user.tab();

  expect(onChange).not.toHaveBeenCalled();
});
