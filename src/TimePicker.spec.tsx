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

test('<TimePicker /> opens again after Escape when tabbing back in', async () => {
  render(
    <>
      <Controlled />
      <button type="button">Elsewhere</button>
    </>,
  );
  const input = screen.getByLabelText('Time');

  await userEvent.click(input);
  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).toHaveFocus();

  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await userEvent.tab({ shift: true });
  expect(input).toHaveFocus();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

describe('<TimePicker /> Now', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 17, 22, 7, 42));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    ['inside the limits', {}, '22:07'],
    ['after max', { max: '17:00' }, '17:00'],
    ['before min', { min: '23:00' }, '23:00'],
  ])('uses the current time %s', async (_, limits, expected) => {
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} {...limits} />);

    await userEvent.click(screen.getByLabelText('Time'));
    await userEvent.click(screen.getByRole('button', { name: 'Now' }));

    expect(onChange).toHaveBeenCalledWith(expected);
  });

  test('rounds the seconds to the step', async () => {
    const onChange = vi.fn();
    render(
      <TimePicker label="Time" onChange={onChange} showSeconds step={15} />,
    );

    await userEvent.click(screen.getByLabelText('Time'));
    await userEvent.click(screen.getByRole('button', { name: 'Now' }));

    expect(onChange).toHaveBeenCalledWith('22:07:30');
  });
});
