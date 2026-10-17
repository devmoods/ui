import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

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
