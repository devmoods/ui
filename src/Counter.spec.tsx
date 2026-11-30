import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Counter, useCounterState } from './Counter';

function Controlled(props: Parameters<typeof Counter>[0]) {
  const state = useCounterState('');
  return <Counter aria-label="Amount" {...props} {...state} />;
}

const input = () => screen.getByRole('spinbutton');

test('<Counter /> can type decimals and negative numbers', async () => {
  const onChange = vi.fn();
  render(<Counter aria-label="Amount" onChange={onChange} />);

  await userEvent.type(input(), '-1.5');
  expect(input()).toHaveValue('-1.5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: -1.5 }),
    }),
  );

  await userEvent.clear(input());
  await userEvent.type(input(), '1.05');
  expect(input()).toHaveValue('1.05');
});

test('<Counter /> keeps unfinished numbers when controlled', async () => {
  render(<Controlled />);

  await userEvent.type(input(), '2.');
  expect(input()).toHaveValue('2.');
  await userEvent.type(input(), '5');
  expect(input()).toHaveValue('2.5');

  await userEvent.clear(input());
  await userEvent.type(input(), '.');
  expect(input()).toHaveValue('.');
});

test('<Counter /> reads a comma as a decimal point', async () => {
  const onChange = vi.fn();
  render(<Counter aria-label="Amount" onChange={onChange} />);

  await userEvent.type(input(), '1,5');
  expect(input()).toHaveValue('1,5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: 1.5 }),
    }),
  );
});

test('<Counter /> ignores letters and clamps to min and max', async () => {
  render(<Controlled min={0} max={10} />);

  await userEvent.type(input(), '5a');
  expect(input()).toHaveValue('5');

  await userEvent.clear(input());
  await userEvent.type(input(), '15');
  expect(input()).toHaveValue('10');
});

test('<Counter /> steps without float errors', async () => {
  render(<Counter aria-label="Amount" defaultValue={0.1} step={0.2} />);

  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveValue('0.3');

  await userEvent.click(input());
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  expect(input()).toHaveValue('-0.1');
});

test('<Counter /> Home and End go to min and max, only when they are set', async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Counter aria-label="Amount" defaultValue={3} />);

  await user.click(input());
  await user.keyboard('{Home}{End}');
  expect(input()).toHaveValue('3');

  rerender(<Counter aria-label="Amount" defaultValue={3} min={1} max={9} />);
  await user.keyboard('{Home}');
  expect(input()).toHaveValue('1');
  await user.keyboard('{End}');
  expect(input()).toHaveValue('9');
});

test('<Counter /> calls its own onKeyDown and keeps the arrow keys', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  render(
    <Counter aria-label="Amount" defaultValue={1} onKeyDown={onKeyDown} />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}');

  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(input()).toHaveValue('2');
});

test('<Counter /> lets onKeyDown stop the default handling', async () => {
  const user = userEvent.setup();
  render(
    <Counter
      aria-label="Amount"
      defaultValue={1}
      onKeyDown={(e) => e.preventDefault()}
    />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}');
  expect(input()).toHaveValue('1');
});

test('<Counter ref /> gets the input', () => {
  const ref = createRef<HTMLInputElement>();
  render(<Counter aria-label="Amount" defaultValue={1} ref={ref} />);

  expect(ref.current).toBe(input());
});

test('<Counter /> uses a decimal keyboard only when needed', () => {
  const { rerender } = render(<Counter aria-label="Amount" min={0} />);
  expect(input()).toHaveAttribute('inputmode', 'numeric');
  expect(input()).toHaveAttribute('pattern', '[0-9]*');

  rerender(<Counter aria-label="Amount" step={0.5} min={0} />);
  expect(input()).toHaveAttribute('inputmode', 'decimal');
  expect(input()).not.toHaveAttribute('pattern');
});

test('<Counter /> syncs a new value from the parent', () => {
  const { rerender } = render(
    <Counter aria-label="Amount" value={1} onChange={() => {}} />,
  );
  rerender(<Counter aria-label="Amount" value={7} onChange={() => {}} />);
  expect(input()).toHaveValue('7');

  rerender(<Counter aria-label="Amount" value="" onChange={() => {}} />);
  expect(input()).toHaveValue('');
});

test('<Counter /> buttons move focus to the input on devices without touch', async () => {
  const spy = vi.spyOn(document, 'createEvent').mockImplementation(() => {
    throw new Error('Not supported');
  });

  render(<Controlled />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('1');
  expect(input()).toHaveFocus();
  spy.mockRestore();
});

test('<Counter /> buttons do not move focus on touch devices', async () => {
  render(<Controlled />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('1');
  expect(input()).not.toHaveFocus();
});

test('<Counter id /> gives the container its own id', () => {
  render(<Controlled id="amount" />);

  expect(input()).toHaveAttribute('id', 'amount');
  expect(document.getElementById('amount-container')).toContainElement(input());
});

test('<Counter /> stays empty when the step is not a number', async () => {
  render(<Controlled step="abc" />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase' }));

  expect(input()).toHaveValue('');
});

test('<Counter /> tells screen readers the number, the limits and errors', async () => {
  const user = userEvent.setup();
  render(
    <Counter aria-label="Tickets" defaultValue={2} min={1} max={4} error />,
  );

  expect(input()).toHaveAttribute('aria-valuenow', '2');
  expect(input()).toHaveAttribute('aria-valuemin', '1');
  expect(input()).toHaveAttribute('aria-valuemax', '4');
  expect(input()).toBeInvalid();

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveAttribute('aria-valuenow', '3');

  await user.clear(input());
  expect(input()).not.toHaveAttribute('aria-valuenow');
});

test('<Counter /> leaves out limits it does not have', () => {
  render(<Counter aria-label="Amount" />);

  expect(input()).not.toHaveAttribute('aria-valuemin');
  expect(input()).not.toHaveAttribute('aria-valuemax');
  expect(input()).not.toBeInvalid();
});

test('<Counter /> leaves out min and max when they are not set', () => {
  render(<Counter aria-label="Guests" defaultValue={1} />);

  const field = screen.getByRole('spinbutton', { name: 'Guests' });
  expect(field).not.toHaveAttribute('min');
  expect(field).not.toHaveAttribute('max');
});
