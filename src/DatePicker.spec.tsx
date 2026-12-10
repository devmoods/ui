import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { addDays, format } from 'date-fns';
import { Profiler, useState } from 'react';
import { onTestFinished } from 'vitest';

import { DatePicker } from './DatePicker';
import { Modal } from './Modal';
import { Panel } from './Panel';
import { Popover } from './Popover';
import { dayName } from './testDayName';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

// Ariakit removes a closed popover after a frame.
const waitForClose = () =>
  waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

// The day keyboard focus is on, as `yyyy-mm-dd`.
const focusedDay = () => document.activeElement?.getAttribute('data-date');

function WithSpy({
  onChange,
  minDate,
}: {
  onChange: (date: Date | null) => void;
  minDate?: Date;
}) {
  const [value, setValue] = useState<Date | null>(new Date(2026, 9, 17));
  return (
    <>
      <DatePicker
        label="Date"
        value={value}
        minDate={minDate}
        onChange={(date) => {
          setValue(date);
          onChange(date);
        }}
      />
      <button type="button">Elsewhere</button>
    </>
  );
}

test('<DatePicker /> opens on click keeping focus in input, exposes combobox ARIA, and closes on Tab or outside click', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const { unmount } = render(
    <>
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onClick={onClick}
      />
      <button type="button">Elsewhere</button>
    </>,
  );
  const input = screen.getByLabelText('Date');

  // aria-expanded is not allowed on a text field, so it is a combobox.
  expect(input).toHaveAttribute('role', 'combobox');
  expect(input).toHaveAttribute('aria-haspopup', 'dialog');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');

  await user.click(input);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(input).toHaveAttribute('aria-expanded', 'true');
  expect(input).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);

  // Clicking again keeps it open, and typing works while focused.
  await user.click(input);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.type(input, 'x');
  expect((input as HTMLInputElement).value.endsWith('x')).toBe(true);

  await user.keyboard('{Escape}');
  await waitForClose();
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');

  // Closes on outside click.
  await user.click(input);
  await user.click(document.body);
  await waitForClose();

  // Closes when focus leaves with Tab.
  await user.click(input);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await user.tab();
  expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  await waitForClose();
  unmount();
});

test('<DatePicker /> re-opens on Shift+Tab after Escape and respects onClick preventDefault', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<WithSpy onChange={vi.fn()} />);
  const input = screen.getByLabelText('Date');

  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();
  expect(input).toHaveFocus();

  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await user.tab({ shift: true });
  expect(input).toHaveFocus();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  unmount();

  render(
    <DatePicker label="Date" onClick={(event) => event.preventDefault()} />,
  );
  const guarded = screen.getByLabelText('Date');
  // Focus opens it. After Escape, a click on the focused field would open
  // it again unless prevented.
  await user.click(guarded);
  await user.keyboard('{Escape}');
  await waitForClose();
  await user.click(guarded);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('<DatePicker /> toggles with the button, focuses day without scrolling, and restores focus on keyboard pick', async () => {
  const user = userEvent.setup();
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  onTestFinished(() => focus.mockRestore());
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');
  const button = screen.getByRole('button', { name: 'Choose date' });

  await user.click(button);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  const day = await screen.findByRole('gridcell', {
    name: dayName('Saturday, October 17, 2026'),
  });
  await waitFor(() => expect(day).toHaveFocus());

  // The popup is not placed yet when the day gets focus; scrolling to it
  // would jump the page to the top.
  const dayCalls = focus.mock.contexts
    .map((context, i) => [context, focus.mock.calls[i][0]] as const)
    .filter(([context]) => context === day);
  expect(dayCalls.length).toBeGreaterThan(0);
  for (const [, options] of dayCalls) {
    expect(options).toEqual({ preventScroll: true });
  }

  // Clicking the button again closes it.
  await user.click(button);
  await waitForClose();

  // Picking with keyboard after opening via button returns focus to input.
  await user.click(button);
  await user.keyboard('{ArrowRight}{Enter}');
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));
  await waitForClose();
  expect(input).toHaveFocus();
});

test('<DatePicker /> moves focus into calendar on ArrowDown, picks with keyboard or mouse, and restores focus on Escape', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { unmount } = render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  // ArrowDown moves focus to selected day, ArrowRight moves to next day, Enter picks and returns focus.
  await user.click(input);
  await user.keyboard('{ArrowDown}');
  expect(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));
  expect(input).toHaveFocus();
  await waitForClose();

  // Mouse click picks day and closes without moving focus back to input.
  await user.click(input);
  await user.keyboard('{ArrowDown}');
  await user.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(input).not.toHaveFocus();
  await waitForClose();

  // Opened with keyboard and closed with Escape, then opened by click and clicked.
  await user.click(input);
  await user.keyboard('{ArrowDown}{Escape}');
  expect(input).toHaveFocus();
  await waitForClose();
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await user.click(input);
  await user.click(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, October 21, 2026'),
    }),
  );
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21));
  expect(input).not.toHaveFocus();
  unmount();

  // Calls onFocus again when focus returns to input after Escape from calendar.
  const onFocus = vi.fn();
  render(<DatePicker label="Date" onFocus={onFocus} />);
  const focusInput = screen.getByLabelText('Date');
  await user.click(focusInput);
  await user.keyboard('{ArrowDown}{Escape}');
  expect(focusInput).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(2);
});

test('<DatePicker /> moves focus on ArrowDown to the nearest allowed day across bounds and disabled dates', async () => {
  const user = userEvent.setup();

  // Today is October 31st, so the allowed day is in another month.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 31, 12));
  try {
    const boundCases = [
      [
        'minDate is after today',
        { minDate: new Date(2026, 10, 1) },
        '2026-11-01',
      ],
      [
        'maxDate is before today',
        { maxDate: new Date(2026, 9, 30) },
        '2026-10-30',
      ],
    ] as const;
    for (const [label, bounds, expected] of boundCases) {
      const { unmount } = render(
        <DatePicker label="Date" value={null} {...bounds} />,
      );
      await user.click(screen.getByLabelText('Date'));
      await user.keyboard('{ArrowDown}');
      expect(focusedDay(), label).toBe(expected);
      unmount();
    }
  } finally {
    vi.useRealTimers();
  }

  // minDate changes while open.
  const value = new Date(2026, 9, 17);
  const { rerender, unmount: unmountDynamic } = render(
    <DatePicker label="Date" value={value} />,
  );
  const input = screen.getByLabelText('Date');
  await user.click(input);
  rerender(
    <DatePicker label="Date" value={value} minDate={new Date(2026, 9, 18)} />,
  );
  expect(input).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();
  unmountDynamic();

  // Value after maxDate.
  const { unmount: unmountMax } = render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      maxDate={new Date(2026, 8, 30)}
    />,
  );
  await user.click(screen.getByLabelText('Date'));
  await user.keyboard('{ArrowDown}');
  expect(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, September 30, 2026'),
    }),
  ).toHaveFocus();
  unmountMax();

  // Disabled weekend day -> nearest allowed weekday.
  const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;
  const { unmount: unmountWeekend } = render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      isDateDisabled={isWeekend}
    />,
  );
  await user.click(screen.getByLabelText('Date'));
  await user.keyboard('{ArrowDown}');
  expect(
    screen.getByRole('gridcell', { name: dayName('Friday, October 16, 2026') }),
  ).toHaveFocus();
  unmountWeekend();

  // Only allowed day at the end of a long (>1 year) window.
  const onChange = vi.fn();
  const minDate = new Date(2026, 9, 17);
  const maxDate = addDays(minDate, 367);
  render(
    <DatePicker
      label="Date"
      value={minDate}
      onChange={onChange}
      minDate={minDate}
      maxDate={maxDate}
      isDateDisabled={(date) => date < maxDate}
    />,
  );
  await user.click(screen.getByLabelText('Date'));
  await user.keyboard('{ArrowDown}');
  expect(focusedDay()).toBe(format(maxDate, 'yyyy-MM-dd'));
  await user.keyboard('{Enter}');
  expect(onChange).toHaveBeenLastCalledWith(maxDate);
});

test('<DatePicker /> commits typed dates on blur/Tab, clears when emptied, and resets invalid text', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { unmount } = render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  // Saves on blur via click outside.
  await user.clear(input);
  await user.type(input, '2026-10-20');
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(input).toHaveValue('2026-10-20');

  // Saves on Tab.
  await user.clear(input);
  await user.type(input, '2026-10-21');
  await user.tab();
  await waitForClose();
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21));

  // Resets invalid text on blur.
  await user.clear(input);
  await user.type(input, 'tomorrow');
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(input).toHaveValue('2026-10-21');

  // Clears when emptied.
  await user.clear(input);
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  expect(onChange).toHaveBeenLastCalledWith(null);
  unmount();

  // Resets typed text on Escape and blur without a value, calling onKeyDown once per key and onBlur.
  const onKeyDown = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <DatePicker label="Date" onKeyDown={onKeyDown} onBlur={onBlur} />
      <button type="button">Elsewhere</button>
    </>,
  );
  const emptyInput = screen.getByLabelText('Date');
  await user.type(emptyInput, 'abc{Escape}');
  expect(emptyInput).toHaveValue('');
  await waitForClose();
  expect(onKeyDown).toHaveBeenCalledTimes(4);

  await user.type(emptyInput, 'abc');
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  expect(emptyInput).toHaveValue('');
  expect(onBlur).toHaveBeenCalled();
});

test('<DatePicker /> validates typed dates against bounds/disabled and supports custom formatDate and parseInput', async () => {
  const user = userEvent.setup();

  // Accepts typed date on the same day as minDate (even with time), rejects before minDate.
  const onMinChange = vi.fn();
  const { unmount: unmountMin } = render(
    <WithSpy onChange={onMinChange} minDate={new Date(2026, 9, 18, 12, 0)} />,
  );
  const minInput = screen.getByLabelText('Date');
  await user.clear(minInput);
  await user.type(minInput, '2026-10-18{Enter}');
  expect(onMinChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));
  await user.clear(minInput);
  await user.type(minInput, '2026-10-17{Enter}');
  expect(onMinChange).toHaveBeenCalledTimes(1);
  unmountMin();

  // Rejects dates after maxDate or disabled.
  const onMaxChange = vi.fn();
  const { unmount: unmountMax } = render(
    <DatePicker
      label="Date"
      onChange={onMaxChange}
      maxDate={new Date(2026, 9, 20)}
      isDateDisabled={(date) => date.getDate() === 15}
    />,
  );
  const maxInput = screen.getByLabelText('Date');
  await user.type(maxInput, '2026-10-21{Enter}');
  await user.clear(maxInput);
  await user.type(maxInput, '2026-10-15{Enter}');
  expect(onMaxChange).not.toHaveBeenCalled();
  await user.clear(maxInput);
  await user.type(maxInput, '2026-10-14{Enter}');
  expect(onMaxChange).toHaveBeenLastCalledWith(new Date(2026, 9, 14));
  unmountMax();

  // Custom formatDate and parseInput.
  const onCustomChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onCustomChange}
      formatDate={(date) =>
        date ? `${date.getDate()}/${date.getMonth() + 1}` : ''
      }
      parseInput={(text) => {
        const [day, month] = text.split('/').map(Number);
        return day && month ? new Date(2026, month - 1, day) : null;
      }}
    />,
  );
  const customInput = screen.getByLabelText('Date');
  expect(customInput).toHaveValue('17/10');
  await user.clear(customInput);
  await user.type(customInput, '20/10{Enter}');
  expect(onCustomChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
});

test('<DatePicker /> handles Enter in forms, onKeyDown preventDefault on Enter, and external value updates over typed text', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
  const onChange = vi.fn();
  const { unmount } = render(
    <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
      <DatePicker label="Date" value={null} onChange={onChange} />
    </form>,
  );
  const input = screen.getByLabelText('Date');

  await user.type(input, '2026-10-18{Enter}');
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));
  expect(onSubmit).not.toHaveBeenCalled();

  // Text that is not a date stays, so the user can fix it.
  await user.type(input, 'x{Enter}');
  expect(onSubmit).not.toHaveBeenCalled();

  // Without typed text, Enter sends the form.
  await user.keyboard('{Escape}{Enter}');
  expect(onSubmit).toHaveBeenCalledTimes(1);
  unmount();

  // onKeyDown preventDefault stops Enter from committing typed text.
  const onPreventedChange = vi.fn();
  const { unmount: unmountPrevented } = render(
    <DatePicker
      label="Date"
      onChange={onPreventedChange}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
        }
      }}
    />,
  );
  await user.type(screen.getByLabelText('Date'), '2026-10-14{Enter}');
  expect(onPreventedChange).not.toHaveBeenCalled();
  unmountPrevented();

  // External value updates override typed text, while same-day Date keeps typed text.
  const { rerender } = render(
    <DatePicker label="Date" value={new Date(2026, 9, 17)} />,
  );
  const extInput = screen.getByLabelText('Date');
  await user.clear(extInput);
  await user.type(extInput, 'nope{Enter}');
  expect(extInput).toHaveValue('nope');

  rerender(<DatePicker label="Date" value={new Date(2026, 9, 20)} />);
  expect(extInput).toHaveValue('2026-10-20');

  await user.type(extInput, 'x');
  rerender(<DatePicker label="Date" value={new Date(2026, 9, 20)} />);
  expect(extInput).toHaveValue('2026-10-20x');
});

test('<DatePicker /> handles typed dates alongside calendar clicks, button close, and Escape (#188)', async () => {
  const user = userEvent.setup();

  // Clicking a day after typing picks the clicked day.
  const onPickChange = vi.fn();
  const { unmount: unmountPick } = render(<WithSpy onChange={onPickChange} />);
  const pickInput = screen.getByLabelText('Date');
  await user.clear(pickInput);
  await user.type(pickInput, '2027-03-15');
  await user.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );
  expect(onPickChange).toHaveBeenCalledTimes(1);
  expect(onPickChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(pickInput).toHaveValue('2026-10-20');
  unmountPick();

  // Closing after focus moved into the calendar saves the typed date.
  const onDialogChange = vi.fn();
  const { unmount: unmountDialog } = render(
    <WithSpy onChange={onDialogChange} />,
  );
  const dialogInput = screen.getByLabelText('Date');
  await user.clear(dialogInput);
  await user.type(dialogInput, '2026-10-22');
  await user.click(screen.getByRole('dialog'));
  expect(onDialogChange).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await waitForClose();
  expect(onDialogChange).toHaveBeenLastCalledWith(new Date(2026, 9, 22));
  expect(dialogInput).toHaveValue('2026-10-22');
  unmountDialog();

  // Closing with the toggle button after interacting with calendar saves the typed date.
  const onButtonChange = vi.fn();
  const { unmount: unmountButton } = render(
    <WithSpy onChange={onButtonChange} />,
  );
  const buttonInput = screen.getByLabelText('Date');
  await user.clear(buttonInput);
  await user.type(buttonInput, '2026-10-22');
  await user.click(screen.getByRole('button', { name: /next month/i }));
  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await waitForClose();
  expect(onButtonChange).toHaveBeenCalledTimes(1);
  expect(onButtonChange).toHaveBeenLastCalledWith(new Date(2026, 9, 22));
  expect(buttonInput).toHaveValue('2026-10-22');
  unmountButton();

  // Escape after clicking inside calendar discards the typed date.
  const onEscChange = vi.fn();
  render(<WithSpy onChange={onEscChange} />);
  const escInput = screen.getByLabelText('Date');
  await user.clear(escInput);
  await user.type(escInput, '2026-10-22');
  await user.click(screen.getByRole('dialog'));
  await user.keyboard('{Escape}');
  await waitForClose();
  expect(onEscChange).not.toHaveBeenCalled();
  expect(escInput).toHaveValue('2026-10-17');
});

test('<DatePicker /> handles Invalid Date values and Invalid Date from parseInput', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const formatDate = vi.fn((date: Date | null) => (date ? 'a date' : ''));
  const { unmount } = render(
    <>
      <DatePicker label="Date" value={new Date('x')} onChange={onChange} />
      <DatePicker
        label="Custom"
        value={new Date('x')}
        formatDate={formatDate}
      />
    </>,
  );
  const input = screen.getByLabelText('Date');

  expect(input).toHaveValue('');
  expect(screen.getByLabelText('Custom')).toHaveValue('');
  expect(formatDate).not.toHaveBeenCalledWith(expect.any(Date));

  // The calendar opens on the current month, with nothing selected.
  await user.click(input);
  expect(screen.getByText(format(new Date(), 'MMMM yyyy'))).toBeVisible();
  expect(screen.queryByRole('gridcell', { selected: true })).toBeNull();
  await user.keyboard('{Escape}');
  expect(input).toHaveValue('');
  expect(onChange).not.toHaveBeenCalled();
  unmount();

  // Invalid Date from parseInput is treated as non-date text.
  const onParseChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onParseChange}
      parseInput={(text) => new Date(text)}
    />,
  );
  const parseInput = screen.getByLabelText('Date');
  await user.clear(parseInput);
  await user.type(parseInput, 'nope{Enter}');
  expect(parseInput).toHaveValue('nope');
  await user.tab();
  expect(parseInput).toHaveValue('2026-10-17');
  expect(onParseChange).not.toHaveBeenCalled();
});

test('<DatePicker /> closes and discards pending input when turning disabled or readOnly (#187)', async () => {
  const user = userEvent.setup();
  for (const prop of ['disabled', 'readOnly'] as const) {
    const onChange = vi.fn();
    const { rerender, unmount } = render(
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByLabelText('Date'));
    expect(screen.getByRole('dialog'), prop).toBeInTheDocument();

    rerender(
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onChange={onChange}
        {...{ [prop]: true }}
      />,
    );
    await waitForClose();

    const input = screen.getByLabelText('Date');
    const button = screen.getByRole('button', { name: 'Choose date' });
    expect(button, prop).toBeDisabled();
    await user.click(button);
    await user.click(input);
    input.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.queryByRole('dialog'), prop).toBeNull();
    expect(onChange, prop).not.toHaveBeenCalled();
    unmount();
  }

  // Enter in a read-only DatePicker keeps a value updated from outside.
  const onReadOnlyChange = vi.fn();
  const { rerender: rerenderReadOnly, unmount: unmountReadOnly } = render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onReadOnlyChange}
      readOnly
    />,
  );
  rerenderReadOnly(
    <DatePicker
      label="Date"
      value={new Date(2027, 1, 2)}
      onChange={onReadOnlyChange}
      readOnly
    />,
  );
  const roInput = screen.getByLabelText('Date');
  await user.click(roInput);
  await user.keyboard('{Enter}');
  expect(onReadOnlyChange).not.toHaveBeenCalled();
  expect(roInput).toHaveValue('2027-02-02');
  unmountReadOnly();

  // Turning read-only while a typed date is waiting discards it.
  const onPendingChange = vi.fn();
  const props = {
    label: 'Date',
    value: new Date(2026, 9, 17),
    onChange: onPendingChange,
  };
  const { rerender: rerenderPending } = render(<DatePicker {...props} />);
  const pendingInput = screen.getByLabelText('Date');
  await user.clear(pendingInput);
  await user.type(pendingInput, '2026-10-22');
  await user.click(screen.getByRole('dialog'));
  rerenderPending(<DatePicker {...props} readOnly />);
  await waitForClose();
  expect(onPendingChange).not.toHaveBeenCalled();
  expect(pendingInput).toHaveValue('2026-10-17');
});

test('<DatePicker /> does not render again when the page scrolls', async () => {
  const user = userEvent.setup();
  const onRender = vi.fn();
  render(
    <Profiler id="picker" onRender={onRender}>
      <DatePicker label="Date" />
    </Profiler>,
  );
  await user.click(screen.getByLabelText('Date'));

  // Ariakit places the popover after a few frames and renders when it is
  // done. Wait until a frame passes without a render.
  const nextFrame = () =>
    act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  await waitFor(async () => {
    onRender.mockClear();
    await nextFrame();
    await nextFrame();
    expect(onRender).not.toHaveBeenCalled();
  });

  for (let i = 0; i < 20; i++) {
    fireEvent.scroll(window);
  }
  await nextFrame();

  expect(onRender).not.toHaveBeenCalled();
});

describe('<DatePicker /> in a portal', () => {
  const findCalendar = async () =>
    (await screen.findByRole('grid')).closest<HTMLElement>('[role="dialog"]')!;
  const waitForCalendarClose = () =>
    waitFor(() => expect(screen.queryByRole('grid')).toBeNull());

  test('portals outside Panel, keeps ThemeScope colors without its z-index, and keeps lang via button', async () => {
    const user = userEvent.setup();

    const { unmount: unmountPanel } = render(
      <Panel data-testid="panel">
        <DatePicker label="Date" />
      </Panel>,
    );
    await user.click(screen.getByLabelText('Date'));
    const panelCal = await findCalendar();
    expect(screen.getByTestId('panel')).not.toContainElement(panelCal);
    expect(panelCal.parentElement).not.toHaveStyle({ position: 'fixed' });
    unmountPanel();

    const { unmount: unmountScope } = render(
      <ThemeScope
        theme={createTheme({
          colors: { surface: '#06131c' },
          zIndex: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        })}
        data-testid="scope"
      >
        <DatePicker label="Date" />
      </ThemeScope>,
    );
    await user.click(screen.getByLabelText('Date'));
    const scopeCal = await findCalendar();
    const scope = screen.getByTestId('scope');
    expect(scope).not.toContainElement(scopeCal);
    expect(scopeCal.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(scope.style.getPropertyValue('--z-index-8')).toBe('8');
    expect(scopeCal.style.getPropertyValue('--z-index-8')).toBe('');
    unmountScope();

    render(
      <dialog open lang="en">
        <DatePicker label="Dato" lang="nb" />
      </dialog>,
    );
    await user.click(screen.getByLabelText('Dato'));
    expect(await findCalendar()).toHaveAttribute('lang', 'nb');
    await user.keyboard('{Escape}');
    await waitForCalendarClose();
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    expect(await findCalendar()).toHaveAttribute('lang', 'nb');
  });

  test('inside Modal, native <dialog>, Popover-in-dialog, and Shadow DOM, portals into host and Escape closes one layer at a time', async () => {
    const user = userEvent.setup();

    // Inside Modal: Escape in calendar closes only calendar.
    const onDismiss = vi.fn();
    const { unmount: unmountModal } = render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <DatePicker label="Date" value={new Date(2026, 9, 17)} />
      </Modal>,
    );
    const modalInput = await screen.findByLabelText('Date');
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    expect(
      await screen.findByRole('gridcell', {
        name: dayName('Saturday, October 17, 2026'),
      }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(modalInput).toHaveFocus();
    expect(onDismiss).not.toHaveBeenCalled();
    await waitForCalendarClose();
    unmountModal();

    // Inside native <dialog>: fixed positioning, Escape in calendar and in input close only calendar.
    const { unmount: unmountNative } = render(
      <dialog open data-testid="native" lang="nb">
        <DatePicker label="Date" value={new Date(2026, 9, 17)} />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const nativeInput = screen.getByLabelText('Date');
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    const nativeCal = await findCalendar();
    expect(screen.getByTestId('native')).toContainElement(nativeCal);
    expect(nativeCal.parentElement).toHaveStyle({ position: 'fixed' });
    expect(nativeCal).toHaveAttribute('lang', 'nb');
    await user.keyboard('{Escape}');
    expect(nativeInput).toHaveFocus();
    await waitForCalendarClose();
    expect(native.closed).toEqual([false]);

    await user.click(nativeInput);
    await findCalendar();
    await user.keyboard('{Escape}');
    await waitForCalendarClose();
    expect(native.closed).toEqual([false, false]);
    await user.keyboard('{Escape}');
    expect(native.closed).toEqual([false, false, true]);
    unmountNative();

    // Inside Popover in <dialog>: fixed positioning, Escape closes calendar then popover.
    const { unmount: unmountPopover } = render(
      <dialog open data-testid="native">
        <Popover title="Filters" content={<DatePicker label="From" />}>
          <button>Open</button>
        </Popover>
      </dialog>,
    );
    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(await screen.findByLabelText('From'));
    const popoverCal = await findCalendar();
    expect(screen.getByTestId('native')).toContainElement(popoverCal);
    expect(popover).not.toContainElement(popoverCal);
    expect(popoverCal.parentElement).toHaveStyle({ position: 'fixed' });
    const popoverNative = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');
    await waitForCalendarClose();
    expect(popover).toBeVisible();
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull(),
    );
    expect(popoverNative.closed).toEqual([false, false]);
    unmountPopover();

    // Inside a Shadow DOM web component in a <dialog>.
    const dialog = document.createElement('dialog');
    dialog.open = true;
    const host = document.createElement('div');
    dialog.append(host);
    document.body.append(dialog);
    onTestFinished(() => dialog.remove());
    const container = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(container);
    render(<DatePicker label="Date" />, { container });
    await user.click(within(container).getByLabelText('Date'));
    await waitFor(() =>
      expect(dialog.querySelector('[role=grid]')).not.toBeNull(),
    );
  });
});

test('<DatePicker /> applies className/style to root, inputClassName to input, and ignores defaultValue', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const props = { defaultValue: '2026-10-17' } as object;
  const { container } = render(
    <DatePicker
      label="Date"
      value={null}
      className="picker"
      style={{ flex: 1 }}
      inputClassName="field"
      {...props}
    />,
  );
  const root = container.firstElementChild as HTMLElement;

  expect(root).toHaveClass('picker');
  expect(root.style.flex).toBe('1 1 0%');
  expect(screen.getByLabelText('Date')).toHaveClass('field');
  expect(screen.getByLabelText('Date')).toHaveValue('');
  expect(error).not.toHaveBeenCalled();
});
