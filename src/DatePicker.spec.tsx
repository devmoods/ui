import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Profiler, useState } from 'react';

import { DatePicker } from './DatePicker';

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

test('<DatePicker /> moves focus into the calendar on ArrowDown', async () => {
  render(<Controlled />);

  await userEvent.click(screen.getByLabelText('Date'));
  await userEvent.keyboard('{ArrowDown}');

  expect(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  ).toHaveFocus();

  await userEvent.keyboard('{ArrowRight}');
  expect(
    screen.getByRole('gridcell', { name: 'October 18th, 2026' }),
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

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(input).toHaveValue('2026-10-20');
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
  expect(screen.queryByRole('dialog')).toBeNull();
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
  expect(screen.queryByRole('dialog')).toBeNull();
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
    screen.getByRole('gridcell', { name: 'October 20th, 2026' }),
  );

  expect(onChange).toHaveBeenLastCalledWith(new Date(2026, 9, 20));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('<DatePicker /> gives focus back to the input on Escape in the calendar', async () => {
  render(<Controlled />);
  const input = screen.getByLabelText('Date');

  await userEvent.click(input);
  await userEvent.keyboard('{ArrowDown}');
  expect(input).not.toHaveFocus();

  await userEvent.keyboard('{Escape}');
  expect(input).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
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

test('<DatePicker /> opens on click and calls onClick', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(<DatePicker label="Date" onClick={onClick} />);

  await user.click(screen.getByLabelText('Date'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(onClick).toHaveBeenCalledTimes(1);

  await user.click(screen.getByLabelText('Date'));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('<DatePicker /> toggles the calendar with the button', async () => {
  const user = userEvent.setup();
  render(<DatePicker label="Date" value={new Date(2026, 9, 17)} />);
  const button = screen.getByRole('button', { name: 'Choose date' });

  await user.click(button);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  ).toHaveFocus();

  await user.click(button);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('<DatePicker /> places the calendar above the input near the bottom', async () => {
  const user = userEvent.setup();
  const spy = vi
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: HTMLElement) {
      const rect =
        this.getAttribute('role') === 'dialog'
          ? { top: 0, left: 0, width: 300, height: 300 }
          : { top: 700, left: 900, width: 200, height: 40 };
      return {
        ...rect,
        x: rect.left,
        y: rect.top,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
        toJSON: () => rect,
      } as DOMRect;
    });

  render(<DatePicker label="Date" />);
  await user.click(screen.getByLabelText('Date'));

  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveStyle({
    top: `${700 - 4 - 300}px`,
    left: `${window.innerWidth - 300 - 4}px`,
    width: '200px',
  });
  spy.mockRestore();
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
  onRender.mockClear();

  for (let i = 0; i < 20; i++) {
    fireEvent.scroll(window);
  }
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

  expect(onRender).not.toHaveBeenCalled();
});

test('<DatePicker /> ignores window events that come after it closed', async () => {
  const user = userEvent.setup();
  const listeners: Record<string, EventListener[]> = {};
  const spy = vi.spyOn(window, 'addEventListener').mockImplementation(function (
    this: Window,
    type,
    listener,
    options,
  ) {
    (listeners[type] ??= []).push(listener as EventListener);
    return EventTarget.prototype.addEventListener.call(
      this,
      type,
      listener,
      options,
    );
  });

  const { unmount } = render(<DatePicker label="Date" />);
  await user.click(screen.getByLabelText('Date'));
  const pointerDown = listeners.pointerdown.at(-1)!;
  const resize = listeners.resize.at(-1)!;

  pointerDown({ target: null } as unknown as Event);
  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();

  act(() => {
    pointerDown({ target: document.body } as unknown as Event);
    resize(new Event('resize'));
  });
  unmount();
  pointerDown({ target: document.body } as unknown as Event);
  spy.mockRestore();
});
