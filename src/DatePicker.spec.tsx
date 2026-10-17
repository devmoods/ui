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
