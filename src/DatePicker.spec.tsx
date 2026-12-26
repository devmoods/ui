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
import { LocaleProvider } from './LocaleProvider';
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

function Controlled() {
  const [value, setValue] = useState<Date | null>(new Date(2026, 9, 17));
  return <DatePicker label="Date" value={value} onChange={setValue} />;
}

test('<DatePicker /> keeps focus in the input when clicked, so you can type', async () => {
  render(<Controlled />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();

  await userEvent.type(input, 'x');

  expect((input as HTMLInputElement).value.endsWith('x')).toBe(true);
});

test('<DatePicker locale /> names its button and days in the language of the locale', async () => {
  render(
    <DatePicker
      label="Dato"
      value={new Date(2026, 9, 17)}
      onChange={() => {}}
      locale="nb-NO"
    />,
  );

  await userEvent.click(screen.getByRole('button', { name: 'Velg dato' }));

  const names = (await screen.findAllByRole('gridcell')).map((cell) =>
    cell.getAttribute('aria-label'),
  );

  expect(names).toContain('lørdag 17. oktober 2026, valgt');
  expect(names).toContain('mandag 28. september 2026, utenfor denne måneden');
});

test('<DatePicker locale /> keeps the texts set on a LocaleProvider', () => {
  render(
    <LocaleProvider locale="en-GB" texts={{ 'datePicker.choose': 'Pick' }}>
      <DatePicker
        label="Dato"
        value={null}
        onChange={() => {}}
        locale="nb-NO"
      />
    </LocaleProvider>,
  );

  expect(screen.getByRole('button', { name: 'Pick' })).toBeInTheDocument();
});

test('<DatePicker /> moves focus into the calendar on ArrowDown', async () => {
  render(<Controlled />);

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveFocus();

  await userEvent.keyboard('{ArrowRight}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();
});

// The day keyboard focus is on, as `yyyy-mm-dd`.
const focusedDay = () => document.activeElement?.getAttribute('data-date');

// Today is October 31st, so the allowed day is in another month.
test.each([
  ['minDate is after today', { minDate: new Date(2026, 10, 1) }, '2026-11-01'],
  ['maxDate is before today', { maxDate: new Date(2026, 9, 30) }, '2026-10-30'],
])(
  '<DatePicker /> moves focus into the calendar on ArrowDown when %s',
  async (_, bounds, expected) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 31, 12));
    try {
      render(<DatePicker label="Date" value={null} {...bounds} />);

      await userEvent.click(screen.getByLabelText('Date'));
      await userEvent.keyboard('{ArrowDown}');

      expect(focusedDay()).toBe(expected);
    } finally {
      vi.useRealTimers();
    }
  },
);

test('<DatePicker /> moves focus to an allowed day when minDate changes while it is open', async () => {
  const value = new Date(2026, 9, 17);
  const { rerender } = render(<DatePicker label="Date" value={value} />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);
  rerender(
    <DatePicker label="Date" value={value} minDate={new Date(2026, 9, 18)} />,
  );

  expect(input).toHaveFocus();

  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Sunday, October 18, 2026') }),
  ).toHaveFocus();
});

test('<DatePicker /> finds the only allowed day at the end of a long window', async () => {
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

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.keyboard('{ArrowDown}');

  expect(focusedDay()).toBe(format(maxDate, 'yyyy-MM-dd'));

  await userEvent.keyboard('{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(maxDate);
});

test('<DatePicker /> moves focus to maxDate on ArrowDown when the value is after it', async () => {
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      maxDate={new Date(2026, 8, 30)}
    />,
  );

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', {
      name: dayName('Wednesday, September 30, 2026'),
    }),
  ).toHaveFocus();
});

test('<DatePicker /> moves focus to the nearest allowed day on ArrowDown', async () => {
  // October 17th, 2026 is a Saturday.
  const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      isDateDisabled={isWeekend}
    />,
  );

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', { name: dayName('Friday, October 16, 2026') }),
  ).toHaveFocus();
});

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

test('<DatePicker /> saves a typed date when the user leaves the field', async () => {
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-20');
  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(input).toHaveValue('2026-10-20');

  // The same with Tab.
  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-21');
  await userEvent.tab();
  await waitForClose();

  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21));
});

test('<DatePicker /> resets text that is not a date when the user leaves', async () => {
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await userEvent.clear(input);
  await userEvent.type(input, 'tomorrow');
  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17');
});

test('<DatePicker /> clears the value when the field is emptied', async () => {
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await userEvent.clear(input);
  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

  expect(onChange).toHaveBeenLastCalledWith(null);
});

test('<DatePicker /> accepts a typed date on the same day as minDate', async () => {
  const onChange = vi.fn();
  render(
    <WithSpy onChange={onChange} minDate={new Date(2026, 9, 18, 12, 0)} />,
  );
  const input = screen.getByLabelText('Date');

  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-18{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));

  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-17{Enter}');

  expect(onChange).toHaveBeenCalledTimes(1);
});

test('<DatePicker /> opens again after Escape when tabbing back in', async () => {
  render(<WithSpy onChange={vi.fn()} />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);
  await userEvent.keyboard('{Escape}');
  await waitForClose();

  expect(input).toHaveFocus();

  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await userEvent.tab({ shift: true });

  expect(input).toHaveFocus();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('<DatePicker /> uses a custom format and parser', async () => {
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onChange}
      formatDate={(date) =>
        date ? `${date.getDate()}/${date.getMonth() + 1}` : ''
      }
      parseInput={(text) => {
        const [day, month] = text.split('/').map(Number);
        return day && month ? new Date(2026, month - 1, day) : null;
      }}
    />,
  );
  const input = screen.getByLabelText('Date');

  expect(input).toHaveValue('17/10');

  await userEvent.clear(input);
  await userEvent.type(input, '20/10{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
});

test('<DatePicker /> rejects typed dates after maxDate or disabled', async () => {
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      onChange={onChange}
      maxDate={new Date(2026, 9, 20)}
      isDateDisabled={(date) => date.getDate() === 15}
    />,
  );
  const input = screen.getByLabelText('Date');

  await userEvent.type(input, '2026-10-21{Enter}');
  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-15{Enter}');

  expect(onChange).not.toHaveBeenCalled();

  await userEvent.clear(input);
  await userEvent.type(input, '2026-10-14{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 14));
});

test('<DatePicker /> resets typed text on Escape and on blur without a value', async () => {
  const onKeyDown = vi.fn();
  const onBlur = vi.fn();
  render(
    <>
      <DatePicker label="Date" onKeyDown={onKeyDown} onBlur={onBlur} />
      <button type="button">Elsewhere</button>
    </>,
  );
  const input = screen.getByLabelText('Date');

  await userEvent.type(input, 'abc{Escape}');

  expect(input).toHaveValue('');

  await waitForClose();

  expect(onKeyDown).toHaveBeenCalled();

  await userEvent.type(input, 'abc');
  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));

  expect(input).toHaveValue('');
  expect(onBlur).toHaveBeenCalled();
});

test('<DatePicker /> sets the value when a day is picked', async () => {
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onChange}
    />,
  );

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));

  await waitForClose();
});

test('<DatePicker /> gives focus back to the input on Escape in the calendar', async () => {
  render(<Controlled />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);
  await userEvent.keyboard('{ArrowDown}');

  expect(input).not.toHaveFocus();

  await userEvent.keyboard('{Escape}');

  expect(input).toHaveFocus();

  await waitForClose();
});

test('<DatePicker /> calls onFocus when focus comes back after Escape', async () => {
  const onFocus = vi.fn();
  render(<DatePicker label="Date" onFocus={onFocus} />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);
  await userEvent.keyboard('{ArrowDown}{Escape}');

  expect(input).toHaveFocus();
  expect(onFocus).toHaveBeenCalledTimes(2);
});

test('<DatePicker /> onKeyDown with preventDefault stops the keys of the field', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      onChange={onChange}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') {
          event.preventDefault();
        }
      }}
    />,
  );
  const input = screen.getByLabelText('Date');

  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();
  await user.keyboard('{ArrowDown}');

  expect(screen.queryByRole('dialog')).toBeNull();

  await user.type(input, '2026-10-14{Enter}');

  expect(onChange).not.toHaveBeenCalled();
});

test('<DatePicker /> onKeyDown is called once on Escape, and the calendar still closes', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  render(<DatePicker label="Date" onKeyDown={onKeyDown} />);

  await user.click(screen.getByLabelText('Date'));

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.type(
    screen.getByRole('combobox', { name: 'Date' }),
    'abc{Escape}',
  );
  await waitForClose();

  expect(screen.getByLabelText('Date')).toHaveValue('');
  expect(onKeyDown).toHaveBeenCalledTimes(4);
});

test('<DatePicker /> onKeyDown can keep the calendar and typed text on Escape', async () => {
  const user = userEvent.setup();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={() => {}}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
        }
      }}
    />,
  );
  const input = screen.getByLabelText('Date');

  await user.click(input);
  await user.type(input, 'x');
  await user.keyboard('{Escape}');
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveValue('2026-10-17x');
});

test.each([
  ['stopPropagation', false],
  ['preventDefault', true],
])(
  '<DatePicker /> in a native <dialog>: Escape after an onKeyDown with %s',
  async (_, prevent) => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <DatePicker
          label="Date"
          value={new Date(2026, 9, 17)}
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
    const input = screen.getByLabelText('Date');

    await user.click(input);
    await user.keyboard('{Escape}');
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    // Only the calendar closes, or nothing when the user prevented it.
    expect(native.closed).toEqual([false]);
    expect(input).toHaveAttribute('aria-expanded', String(prevent));
  },
);

test('<DatePicker /> opens again on focus after a day is picked without moving focus', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <>
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onChange={onChange}
      />
      <button type="button">Next</button>
    </>,
  );
  const input = screen.getByLabelText('Date');

  await user.click(input);
  // Like a screen reader click: focus stays in the input.
  fireEvent.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );

  expect(onChange).toHaveBeenCalledWith(new Date(2026, 9, 20));

  await waitForClose();

  expect(input).toHaveFocus();

  await user.tab();
  await user.click(input);

  expect(await screen.findByRole('dialog')).toBeInTheDocument();
});

test('<DatePicker /> onClick with preventDefault keeps the calendar closed', async () => {
  const user = userEvent.setup();
  render(
    <DatePicker label="Date" onClick={(event) => event.preventDefault()} />,
  );
  const input = screen.getByLabelText('Date');

  // Focus opens it. After Escape, a click on the focused field would open
  // it again.
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitForClose();
  await user.click(input);

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('<DatePicker /> opens on click and calls onClick', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(<DatePicker label="Date" onClick={onClick} />);

  await user.click(screen.getByLabelText('Date'));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(onClick).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole('combobox', { name: 'Date' }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('<DatePicker /> toggles the calendar with the button', async () => {
  const user = userEvent.setup();
  render(<DatePicker label="Date" value={new Date(2026, 9, 17)} />);
  const button = screen.getByRole('button', { name: 'Choose date' });

  await user.click(button);

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(
    screen.getByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveFocus();

  await user.click(button);
  await waitForClose();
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

test('<DatePicker /> gives focus back to the input after a day is picked with the keyboard', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.click(input);
  await user.keyboard('{ArrowDown}{ArrowRight}{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));
  expect(input).toHaveFocus();

  await waitForClose();
});

test('<DatePicker /> gives focus back to the input after a keyboard pick, also when opened with the button', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await user.keyboard('{ArrowRight}{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 18));

  await waitForClose();

  expect(input).toHaveFocus();
});

test('<DatePicker /> does not scroll the page when the button moves focus to a day', async () => {
  // The popup is not placed yet when the day gets focus. Scrolling to it
  // then jumps the page to the top.
  const user = userEvent.setup();
  const focus = vi.spyOn(HTMLElement.prototype, 'focus');
  // Restored also when an assertion fails.
  onTestFinished(() => focus.mockRestore());
  render(<WithSpy onChange={vi.fn()} />);

  await user.click(screen.getByRole('button', { name: 'Choose date' }));

  const day = await screen.findByRole('gridcell', { selected: true });
  await waitFor(() => expect(day).toHaveFocus());
  const dayCalls = focus.mock.contexts
    .map((context, i) => [context, focus.mock.calls[i][0]] as const)
    .filter(([context]) => context === day);

  expect(dayCalls.length).toBeGreaterThan(0);

  for (const [, options] of dayCalls) {
    expect(options).toEqual({ preventScroll: true });
  }
});

// Focus goes back to the input after a pick, so the user keeps their place
// in the form. Not after a touch, as that opens the on-screen keyboard.
test('<DatePicker /> gives focus back to the input when a day is clicked', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  // Opened by a click on the input.
  await user.click(input);
  await user.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));

  await waitForClose();
  await waitFor(() => expect(input).toHaveFocus());

  // Opened with the button, which moves focus into the calendar.
  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await user.click(
    await screen.findByRole('gridcell', {
      name: dayName('Wednesday, October 21, 2026'),
    }),
  );

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21));

  await waitForClose();
  await waitFor(() => expect(input).toHaveFocus());
});

test('<DatePicker /> leaves focus alone when a day is tapped', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await user.pointer({
    keys: '[TouchA]',
    target: await screen.findByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  });

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));

  await waitForClose();

  expect(input).not.toHaveFocus();

  // A key after the tap gives focus back again.
  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  await waitFor(() =>
    expect(screen.getByRole('gridcell', { selected: true })).toHaveFocus(),
  );
  await user.keyboard('{ArrowRight}{Enter}');

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 21));

  await waitForClose();
  await waitFor(() => expect(input).toHaveFocus());
});

test('<DatePicker /> closes when focus leaves with Tab', async () => {
  const user = userEvent.setup();
  render(<WithSpy onChange={vi.fn()} />);

  await user.click(screen.getByLabelText('Date'));

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.tab();

  expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();

  await waitForClose();
});

test('<DatePicker /> closes on a click outside', async () => {
  const user = userEvent.setup();
  render(<WithSpy onChange={vi.fn()} />);

  await user.click(screen.getByLabelText('Date'));
  await user.click(document.body);
  await waitForClose();
});

test('<DatePicker /> in a Modal: Escape closes the calendar, not the Modal', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  render(
    <Modal title="Booking" onDismiss={onDismiss}>
      <DatePicker label="Date" value={new Date(2026, 9, 17)} />
    </Modal>,
  );
  const input = await screen.findByLabelText('Date');

  await user.click(screen.getByRole('button', { name: 'Choose date' }));

  expect(
    await screen.findByRole('gridcell', {
      name: dayName('Saturday, October 17, 2026'),
    }),
  ).toHaveFocus();

  await user.keyboard('{Escape}');

  expect(input).toHaveFocus();
  expect(onDismiss).not.toHaveBeenCalled();

  await waitFor(() =>
    expect(screen.queryByRole('grid')).not.toBeInTheDocument(),
  );
});

test('<DatePicker /> in a Modal: Escape throws away typed text, then closes the Modal', async () => {
  const user = userEvent.setup();
  const onDismiss = vi.fn();
  render(
    <Modal title="Booking" onDismiss={onDismiss}>
      <DatePicker label="Date" value={new Date(2026, 9, 17)} />
    </Modal>,
  );
  const input = await screen.findByLabelText('Date');
  const value = (input as HTMLInputElement).value;

  // Focus opens the calendar. Escape closes it.
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'));

  expect(onDismiss).not.toHaveBeenCalled();

  // Typed text with the calendar closed is thrown away.
  await user.keyboard('abc');

  expect(input).toHaveAttribute('aria-expanded', 'false');

  await user.keyboard('{Escape}');

  expect(input).toHaveValue(value);
  expect(onDismiss).not.toHaveBeenCalled();

  // With nothing to throw away, Escape closes the Modal.
  await user.keyboard('{Escape}');

  expect(onDismiss).toHaveBeenCalledTimes(1);
});

test('<DatePicker /> shows an empty field for an Invalid Date', async () => {
  const onChange = vi.fn();
  const formatDate = vi.fn((date: Date | null) => (date ? 'a date' : ''));
  render(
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
  await userEvent.click(input);

  expect(screen.getByText(format(new Date(), 'MMMM yyyy'))).toBeVisible();
  expect(screen.queryByRole('gridcell', { selected: true })).toBeNull();

  await userEvent.keyboard('{Escape}');

  expect(input).toHaveValue('');
  expect(onChange).not.toHaveBeenCalled();
});

test('<DatePicker /> treats an Invalid Date from parseInput as text that is not a date', async () => {
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onChange}
      parseInput={(text) => new Date(text)}
    />,
  );
  const input = screen.getByLabelText('Date');

  await userEvent.clear(input);
  await userEvent.type(input, 'nope{Enter}');

  expect(input).toHaveValue('nope');

  await userEvent.tab();

  expect(input).toHaveValue('2026-10-17');
  expect(onChange).not.toHaveBeenCalled();
});

test.each([['disabled'], ['readOnly']])(
  'a %s <DatePicker /> does not open its calendar (#187)',
  async (prop) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByLabelText('Date'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // It closes when it is locked while open.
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

    expect(button).toBeDisabled();

    await user.click(button);
    await user.click(input);
    input.focus();
    await user.keyboard('{ArrowDown}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  },
);

test('<DatePicker /> picks a clicked day after a date was typed (#188)', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, '2027-03-15');
  await user.click(
    screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    }),
  );

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(input).toHaveValue('2026-10-20');
});

test('<DatePicker /> saves a typed date when the calendar closes after focus moved into it', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, '2026-10-22');
  await user.click(screen.getByRole('dialog'));

  expect(onChange).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await waitForClose();

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 22));
  expect(input).toHaveValue('2026-10-22');
});

test('<DatePicker /> saves a typed date when the button closes the calendar after a press in it', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, '2026-10-22');
  await user.click(screen.getByRole('button', { name: /next month/i }));
  await user.click(screen.getByRole('button', { name: 'Choose date' }));

  await waitForClose();

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 22));
  expect(input).toHaveValue('2026-10-22');
});

test('<DatePicker /> throws away a typed date on Escape after a press in the calendar', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<WithSpy onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, '2026-10-22');
  await user.click(screen.getByRole('dialog'));
  await user.keyboard('{Escape}');

  await waitForClose();

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17');
});

test('Enter in a read-only <DatePicker /> keeps a value set from outside', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { rerender } = render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onChange}
      readOnly
    />,
  );
  rerender(
    <DatePicker
      label="Date"
      value={new Date(2027, 1, 2)}
      onChange={onChange}
      readOnly
    />,
  );
  const input = screen.getByLabelText('Date');
  await user.click(input);
  await user.keyboard('{Enter}');

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2027-02-02');
});

test('<DatePicker /> throws away a waiting typed date when it turns read-only', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const props = { label: 'Date', value: new Date(2026, 9, 17), onChange };
  const { rerender } = render(<DatePicker {...props} />);
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, '2026-10-22');
  await user.click(screen.getByRole('dialog'));
  rerender(<DatePicker {...props} readOnly />);

  await waitForClose();

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17');
});

describe('<DatePicker /> in a portal', () => {
  // The popup around the calendar grid.
  const findCalendar = async () =>
    (await screen.findByRole('grid')).closest<HTMLElement>('[role="dialog"]')!;

  const waitForCalendarClose = () =>
    waitFor(() => expect(screen.queryByRole('grid')).toBeNull());

  test('is not inside a Panel, so its overflow hidden does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <Panel data-testid="panel">
        <DatePicker label="Date" />
      </Panel>,
    );

    await user.click(screen.getByLabelText('Date'));
    const calendar = await findCalendar();

    expect(screen.getByTestId('panel')).not.toContainElement(calendar);
    expect(calendar.parentElement).not.toHaveStyle({ position: 'fixed' });
  });

  test('inside a native <dialog>, it goes into the dialog, and each Escape closes one', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native" lang="nb">
        <DatePicker label="Date" value={new Date(2026, 9, 17)} />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const input = screen.getByLabelText('Date');

    // A modal <dialog> makes the rest of the page inert, and is drawn above
    // it. Fixed, so the dialog's own overflow does not cut it off.
    await user.click(screen.getByRole('button', { name: 'Choose date' }));
    const calendar = await findCalendar();

    expect(screen.getByTestId('native')).toContainElement(calendar);
    expect(calendar.parentElement).toHaveStyle({ position: 'fixed' });
    expect(calendar).toHaveAttribute('lang', 'nb');
    expect(
      await screen.findByRole('gridcell', {
        name: dayName('Saturday, October 17, 2026'),
      }),
    ).toHaveFocus();

    // Escape in the calendar closes only the calendar.
    await user.keyboard('{Escape}');

    expect(input).toHaveFocus();

    await waitForCalendarClose();

    expect(native.closed).toEqual([false]);

    // Escape in the input, with the calendar open, closes only the calendar.
    await user.click(input);
    await findCalendar();

    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitForCalendarClose();

    expect(native.closed).toEqual([false, false]);

    // With the calendar closed, Escape closes the <dialog>.
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false, false, true]);
  });

  test('inside a Popover in a <dialog>, it is fixed, so the dialog does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native">
        <Popover title="Filters" content={<DatePicker label="From" />}>
          <button>Open</button>
        </Popover>
      </dialog>,
    );

    await user.click(screen.getByRole('button', { name: 'Open' }));
    const popover = await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(await screen.findByLabelText('From'));
    const calendar = await findCalendar();

    expect(screen.getByTestId('native')).toContainElement(calendar);
    expect(popover).not.toContainElement(calendar);
    expect(calendar.parentElement).toHaveStyle({ position: 'fixed' });

    // The first Escape closes the calendar, the second the popover. Neither
    // closes the <dialog>.
    const native = watchDialogEscape(screen.getByTestId('native'));
    await user.keyboard('{Escape}');
    await waitForCalendarClose();

    expect(popover).toBeVisible();

    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Filters' })).toBeNull(),
    );

    expect(native.closed).toEqual([false, false]);
  });

  test('keeps the colors of a ThemeScope, but stacks like the page', async () => {
    const user = userEvent.setup();
    render(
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
    const calendar = await findCalendar();
    const scope = screen.getByTestId('scope');

    expect(scope).not.toContainElement(calendar);
    expect(calendar.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    // The calendar is next to the page or Modal, not in the scope. With the
    // scope's lower z-index scale, a Modal would cover it.
    expect(scope.style.getPropertyValue('--z-index-8')).toBe('8');
    expect(calendar.style.getPropertyValue('--z-index-8')).toBe('');
  });

  test('has the language of the field, also when opened with the button', async () => {
    const user = userEvent.setup();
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

  test('in a web component in a <dialog>, it goes into the dialog', async () => {
    const user = userEvent.setup();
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

test('<DatePicker /> puts className and style on the outer element', () => {
  const { container } = render(
    <DatePicker
      label="Date"
      value={null}
      className="picker"
      style={{ flex: 1 }}
      inputClassName="field"
    />,
  );
  const root = container.firstElementChild as HTMLElement;

  expect(root).toHaveClass('picker');
  expect(root.style.flex).toBe('1 1 0%');
  expect(screen.getByLabelText('Date')).toHaveClass('field');
});

test('<DatePicker /> leaves out a defaultValue from JavaScript', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const props = { defaultValue: '2026-10-17' } as object;
  render(<DatePicker label="Date" value={null} {...props} />);

  expect(screen.getByLabelText('Date')).toHaveValue('');
  expect(error).not.toHaveBeenCalled();
});

test('<DatePicker /> saves typed text on Enter without sending the form', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
  const onChange = vi.fn();
  render(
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
});

test('<DatePicker /> shows a new value from outside over typed text', async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <DatePicker label="Date" value={new Date(2026, 9, 17)} />,
  );
  const input = screen.getByLabelText('Date');

  await user.clear(input);
  await user.type(input, 'nope{Enter}');

  expect(input).toHaveValue('nope');

  rerender(<DatePicker label="Date" value={new Date(2026, 9, 20)} />);

  expect(input).toHaveValue('2026-10-20');

  // The same day as a new Date keeps the typed text.
  await user.type(input, 'x');
  rerender(<DatePicker label="Date" value={new Date(2026, 9, 20)} />);

  expect(input).toHaveValue('2026-10-20x');
});

test('<DatePicker /> tells screen readers that it opens a calendar', async () => {
  const user = userEvent.setup();
  render(<Controlled />);
  const input = screen.getByLabelText('Date');

  // aria-expanded is not allowed on a text field, so it is a combobox.
  expect(input).toHaveAttribute('role', 'combobox');
  expect(input).toHaveAttribute('aria-haspopup', 'dialog');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');

  await user.click(input);

  expect(input).toHaveAttribute('aria-expanded', 'true');
  expect(input).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);

  await user.keyboard('{Escape}');
  await waitForClose();

  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');
});

describe('<DatePicker /> in a fieldset that is disabled while it is open', () => {
  const renderOpen = async () => {
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <DatePicker
          label="Date"
          value={new Date(2026, 9, 17)}
          onChange={onChange}
        />
      </fieldset>,
    );
    await userEvent.click(screen.getByLabelText('Date'));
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

  test('does not change the value', async () => {
    const { onChange, fieldset } = await renderOpen();
    const day = screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    });
    // Before the calendar sees it and closes.
    act(() => {
      fieldset.disabled = true;
      fireEvent.click(day);
    });
    await waitForClose();

    expect(onChange).not.toHaveBeenCalled();
  });
});

test('<DatePicker /> ignores Enter and Escape during IME composition', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17)}
      onChange={onChange}
    />,
  );
  const input = screen.getByLabelText('Date');

  await user.click(input);

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.clear(input);
  await user.type(input, '2026');

  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });

  expect(input).toHaveValue('2026');
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });

  expect(input).toHaveValue('2026');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

const day = (name: string) =>
  screen.getByRole('gridcell', { name: dayName(name) });

function ControlledWith({
  onChange,
}: {
  onChange: (value: Date | null) => void;
}) {
  const [value, setValue] = useState<Date | null>(new Date(2026, 9, 17));
  return (
    <DatePicker
      label="Date"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

test.each([
  ['in the shown month', '2026-10-25', 'Sunday, October 25, 2026'],
  ['in another month', '2026-11-25', 'Wednesday, November 25, 2026'],
])(
  '<DatePicker /> saves a typed date before ArrowDown moves focus to its day, %s',
  async (_, text, name) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ControlledWith onChange={onChange} />);
    const input = screen.getByLabelText('Date');

    await user.click(input);
    await user.clear(input);
    await user.keyboard(`${text}{ArrowDown}`);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(new Date(`${text}T00:00`));

    await waitFor(() => expect(day(name)).toHaveFocus());

    expect(day(name)).toHaveAttribute('tabindex', '0');

    // Enter picks the focused day, and focus goes back to the input.
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(new Date(`${text}T00:00`));

    await waitForClose();

    expect(input).toHaveFocus();
  },
);

test('<DatePicker /> throws away text that is not a date on ArrowDown', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<ControlledWith onChange={onChange} />);
  const input = screen.getByLabelText('Date');

  await user.click(input);
  await user.clear(input);
  await user.keyboard('not a date{ArrowDown}');

  expect(onChange).not.toHaveBeenCalled();
  expect(input).toHaveValue('2026-10-17');

  await waitFor(() => expect(day('Saturday, October 17, 2026')).toHaveFocus());
});

test.each([
  ['after a move between days', true],
  ['after the month was changed', false],
])(
  '<DatePicker /> Tab after typing goes on to the next field, %s',
  async (_, byKeys) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <ControlledWith onChange={onChange} />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByLabelText('Date');

    await user.click(input);
    if (byKeys) {
      await user.keyboard('{ArrowDown}');
      await waitFor(() =>
        expect(day('Saturday, October 17, 2026')).toHaveFocus(),
      );
      await user.keyboard('{ArrowRight}');
    } else {
      await user.click(screen.getByRole('button', { name: 'Next month' }));
    }
    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-25');
    await user.tab();

    expect(onChange).toHaveBeenCalledExactlyOnceWith(new Date(2026, 10, 25));

    await waitForClose();

    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  },
);

test.each([['Enter'], ['ArrowDown']])(
  '<DatePicker /> %s does nothing when onKeyDown disables the fieldset',
  async (key) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <DatePicker
          label="Date"
          value={new Date(2026, 9, 17)}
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
    const input = screen.getByLabelText('Date');

    await user.click(input);
    await user.keyboard('{Escape}');
    await waitForClose();
    await user.keyboard('{Control>}a{/Control}2026-11-01');
    fireEvent.keyDown(input, { key });
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  },
);

test('<DatePicker /> does not move or pick days with keys of an input method', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<ControlledWith onChange={onChange} />);

  await user.click(screen.getByRole('button', { name: 'Choose date' }));
  const start = day('Saturday, October 17, 2026');
  await waitFor(() => expect(start).toHaveFocus());
  for (const key of ['ArrowDown', 'Enter']) {
    fireEvent.keyDown(start, { key, isComposing: true });
    fireEvent.keyDown(start, { key, keyCode: 229 });
  }

  expect(start).toHaveFocus();
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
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

describe('<DatePicker /> with an onChange that throws', () => {
  const renderThrowing = () => {
    const errors = catchWindowErrors();
    const onChange = vi.fn(() => {
      throw new Error('Not saved');
    });
    render(
      <DatePicker
        label="Date"
        value={new Date(2026, 9, 17)}
        onChange={onChange}
      />,
    );
    return { errors, onChange, input: screen.getByLabelText('Date') };
  };

  test('Enter and then Tab try to save the typed date once', async () => {
    const user = userEvent.setup();
    const { errors, onChange, input } = renderThrowing();

    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-01{Enter}');
    await user.tab();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);
    expect(input).toHaveValue('2026-10-17');
  });

  test('a click outside closes the calendar, and the field shows the value', async () => {
    const user = userEvent.setup();
    const { errors, onChange, input } = renderThrowing();

    await user.click(input);
    await user.clear(input);
    await user.keyboard('2026-11-01');
    // A press in the calendar leaves the text to be saved on close.
    fireEvent.pointerDown(day('Thursday, October 22, 2026'));
    act(() => day('Thursday, October 22, 2026').focus());
    await user.click(document.body);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);

    await waitForClose();

    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('2026-10-17');
  });
});

test('names the calendar dialog from the field label', async () => {
  const user = userEvent.setup();
  render(<DatePicker label="Arrival" />);
  await user.click(screen.getByRole('combobox'));

  expect(await screen.findByRole('dialog')).toHaveAccessibleName('Arrival');
});

test('checks the parsed day at midnight even when the parser includes a time', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Arrival"
      parseInput={() => new Date(2026, 1, 4, 12)}
      isDateDisabled={(date) => date.getHours() === 0}
      onChange={onChange}
    />,
  );
  await user.type(screen.getByRole('combobox'), '4{Enter}');

  expect(onChange).not.toHaveBeenCalled();
});

// Focus stays in the field, so no blur ends the press.
describe.each([
  ['a finger scrolled the days', true],
  ['a press that did not move focus', false],
])('<DatePicker /> after %s', (_, canceled) => {
  const renderPressed = async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <DatePicker
          label="Date"
          defaultValue={new Date(2026, 9, 17)}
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
    await user.keyboard('2026-11-05');

    if (leave === 'Tab') {
      await user.tab();
    } else {
      await user.click(screen.getByLabelText('Note'));
    }

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 10, 5));
  });

  test('text typed after Escape is saved when focus leaves the field', async () => {
    const { user, onChange, input } = await renderPressed();
    await user.keyboard('{Escape}');
    await waitForClose();
    await user.clear(input);
    await user.keyboard('2026-11-05');

    expect(screen.queryByRole('grid')).toBeNull();

    await user.click(screen.getByLabelText('Note'));

    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 10, 5));
  });
});

// The browser blurs the field when the user goes to another tab or app, and
// focuses it again on the way back. It is the active element all the time.
test('<DatePicker /> does not open when the user comes back to the tab', async () => {
  const user = userEvent.setup();
  render(
    <DatePicker
      label="Date"
      defaultValue={new Date(2026, 9, 17)}
      onChange={() => {}}
    />,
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

describe('<DatePicker /> Tab in the calendar', () => {
  const renderOpen = async (props = {}) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <input aria-label="Before" />
        <DatePicker
          label="Date"
          defaultValue={new Date(2026, 9, 17)}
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
    await user.keyboard('2026-11-05{ArrowDown}');
    await waitFor(() =>
      expect(document.activeElement).toHaveAttribute('role', 'gridcell'),
    );

    await user.tab();

    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 10, 5));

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

test('<DatePicker /> keeps the value when typed text is changed back', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <DatePicker
      label="Date"
      value={new Date(2026, 9, 17, 14, 30)}
      onChange={onChange}
    />,
  );

  await user.type(screen.getByLabelText('Date'), 'x{Backspace}');
  await user.tab();

  expect(onChange).not.toHaveBeenCalled();
});
