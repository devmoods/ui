import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Calendar, DateRangeCalendar } from './Calendar';

const value = new Date(2026, 9, 17);

test('<Calendar /> does not take focus when it mounts', () => {
  render(
    <>
      <input aria-label="Before" autoFocus />
      <Calendar value={value} />
    </>,
  );

  expect(screen.getByLabelText('Before')).toHaveFocus();
});

test('<Calendar autoFocus /> focuses the selected day', () => {
  render(<Calendar value={value} autoFocus />);

  expect(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  ).toHaveFocus();
});

test('<Calendar /> moves focus with the arrow keys', async () => {
  render(<Calendar value={value} />);

  await userEvent.click(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  );
  await userEvent.keyboard('{ArrowRight}');
  expect(
    screen.getByRole('gridcell', { name: 'October 18th, 2026' }),
  ).toHaveFocus();

  await userEvent.keyboard('{ArrowDown}');
  expect(
    screen.getByRole('gridcell', { name: 'October 25th, 2026' }),
  ).toHaveFocus();
});

test('<DateRangeCalendar /> does not take focus when it mounts', () => {
  render(
    <>
      <input aria-label="Before" autoFocus />
      <DateRangeCalendar value={{ start: value, end: null }} />
    </>,
  );

  expect(screen.getByLabelText('Before')).toHaveFocus();
});

test('<Calendar autoFocus /> lets the arrow keys move away from the selected day', async () => {
  render(<Calendar value={value} autoFocus />);

  await userEvent.keyboard('{ArrowRight}');

  expect(
    screen.getByRole('gridcell', { name: 'October 18th, 2026' }),
  ).toHaveFocus();
});

test('<Calendar /> stays on the shown month when the parent re-renders', async () => {
  const { rerender } = render(<Calendar value={new Date(2026, 9, 17)} />);

  await userEvent.click(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  );
  await userEvent.keyboard('{PageDown}');
  expect(screen.getByText('November 2026')).toBeInTheDocument();

  // A new Date object for the same day.
  rerender(<Calendar value={new Date(2026, 9, 17)} />);
  expect(screen.getByText('November 2026')).toBeInTheDocument();
});

test('<Calendar /> continues from a value set from outside', async () => {
  const { rerender } = render(<Calendar value={value} />);
  await userEvent.click(
    screen.getByRole('gridcell', { name: 'October 17th, 2026' }),
  );

  rerender(<Calendar value={new Date(2027, 2, 10)} />);
  expect(screen.getByText('March 2027')).toBeInTheDocument();

  await userEvent.keyboard('{ArrowRight}');
  expect(
    screen.getByRole('gridcell', { name: 'March 11th, 2027' }),
  ).toHaveFocus();
});
