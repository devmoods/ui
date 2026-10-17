import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { TimePicker } from './TimePicker';

function Controlled() {
  const [value, setValue] = useState<string | null>('09:30');
  return <TimePicker label="Time" value={value} onChange={setValue} />;
}

beforeAll(() => {
  // Not implemented in jsdom.
  Element.prototype.scrollIntoView = vi.fn();
});

const column = (name: 'hours' | 'minutes') =>
  document.querySelector(
    `[role=listbox][aria-labelledby="timepicker-${name}-label"]`,
  )!;

test('<TimePicker /> keeps focus in the input when clicked, so you can type', async () => {
  render(<Controlled />);
  const input = screen.getByLabelText('Time');

  await userEvent.click(input);
  await new Promise((resolve) => setTimeout(resolve, 10));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();
});

test('<TimePicker /> keyboard focus stays in the column the user is in', async () => {
  render(<Controlled />);

  await userEvent.click(screen.getByLabelText('Time'));
  await userEvent.keyboard('{ArrowDown}');
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(column('hours')).toContainElement(
    document.activeElement as HTMLElement,
  );

  await userEvent.keyboard('{ArrowRight}');
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(column('minutes')).toContainElement(
    document.activeElement as HTMLElement,
  );
  expect(document.activeElement).toHaveTextContent('30');

  await userEvent.keyboard('{ArrowDown}');
  await new Promise((resolve) => setTimeout(resolve, 10));
  expect(column('minutes')).toContainElement(
    document.activeElement as HTMLElement,
  );
  expect(document.activeElement).toHaveTextContent('31');
});
