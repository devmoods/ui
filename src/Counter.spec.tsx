import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Counter, useCounterState } from './Counter';
import { LocaleProvider } from './LocaleProvider';

function Controlled(props: Parameters<typeof Counter>[0]) {
  const state = useCounterState('');
  return <Counter aria-label="Amount" {...props} {...state} />;
}

const input = () => screen.getByRole('spinbutton');

test('<Counter /> types decimals, negatives, commas, ignores letters, and keeps unfinished controlled text', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const { unmount } = render(
    <Counter aria-label="Amount" onChange={onChange} />,
  );

  await user.type(input(), '-1.5');
  expect(input()).toHaveValue('-1.5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: -1.5 }),
    }),
  );

  await user.clear(input());
  await user.type(input(), '1.05');
  expect(input()).toHaveValue('1.05');

  await user.clear(input());
  await user.type(input(), '1,5');
  expect(input()).toHaveValue('1,5');
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({
      target: expect.objectContaining({ value: 1.5 }),
    }),
  );
  unmount();

  render(<Controlled />);

  await user.type(input(), '2a.');
  expect(input()).toHaveValue('2.');
  await user.type(input(), '5');
  expect(input()).toHaveValue('2.5');

  await user.clear(input());
  await user.type(input(), '.');
  expect(input()).toHaveValue('.');
});

test('<Counter /> clamps typed out-of-range values on blur, and leaves valid, unfinished, and parent values alone', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onBlur = vi.fn();
  function Field() {
    const state = useCounterState('');
    return (
      <Counter
        aria-label="Age"
        min={18}
        max={99}
        value={state.value}
        onChange={(e) => {
          onChange(e.target.value);
          state.onChange?.(e);
        }}
        onBlur={onBlur}
      />
    );
  }
  const { unmount } = render(<Field />);

  await user.type(input(), '25');
  expect(input()).toHaveValue('25');
  expect(onChange).toHaveBeenLastCalledWith(25);

  await user.clear(input());
  await user.type(input(), '5');
  expect(input()).toHaveValue('5');
  await user.tab();
  expect(input()).toHaveValue('18');
  expect(onChange).toHaveBeenLastCalledWith(18);
  expect(onBlur).toHaveBeenCalledTimes(1);

  await user.clear(input());
  await user.type(input(), '150');
  expect(input()).toHaveValue('150');
  await user.tab();
  expect(input()).toHaveValue('99');
  expect(onChange).toHaveBeenLastCalledWith(99);
  unmount();

  const onUncontrolledChange = vi.fn();
  const { unmount: unmountUncontrolled } = render(
    <Counter
      aria-label="Amount"
      min={1}
      max={9}
      onChange={onUncontrolledChange}
    />,
  );

  await user.type(input(), '5');
  await user.tab();
  expect(input()).toHaveValue('5');
  expect(onUncontrolledChange).toHaveBeenCalledTimes(1);

  await user.clear(input());
  await user.type(input(), '-');
  await user.tab();
  expect(input()).toHaveValue('-');
  unmountUncontrolled();

  const onParentChange = vi.fn();
  render(
    <Counter
      aria-label="Amount"
      value={50}
      min={1}
      max={10}
      onChange={onParentChange}
    />,
  );

  await user.click(input());
  await user.tab();
  expect(input()).toHaveValue('50');
  expect(onParentChange).not.toHaveBeenCalled();
});

test('<Counter /> steps without float errors, ignores invalid step, and handles Home, End, and arrow clamping', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <Counter aria-label="Amount" defaultValue={0.1} step={0.2} />,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveValue('0.3');

  await user.click(input());
  await user.keyboard('{ArrowDown}{ArrowDown}');
  expect(input()).toHaveValue('-0.1');
  unmount();

  const { rerender, unmount: unmountHomeEnd } = render(
    <Counter aria-label="Amount" defaultValue={3} />,
  );
  await user.click(input());
  await user.keyboard('{Home}{End}');
  expect(input()).toHaveValue('3');

  rerender(<Counter aria-label="Amount" defaultValue={3} min={1} max={9} />);
  await user.keyboard('{Home}');
  expect(input()).toHaveValue('1');
  await user.keyboard('{End}');
  expect(input()).toHaveValue('9');
  unmountHomeEnd();

  const { unmount: unmountClamp } = render(<Controlled min={18} max={99} />);
  await user.type(input(), '2');
  expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();
  await user.keyboard('{ArrowUp}');
  expect(input()).toHaveValue('18');

  await user.clear(input());
  await user.type(input(), '150');
  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  await user.keyboard('{ArrowDown}');
  expect(input()).toHaveValue('99');
  unmountClamp();

  render(<Controlled step="abc" />);
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveValue('');
});

test('<Counter /> calls user onKeyDown while keeping arrow keys, and syncs parent value changes', async () => {
  const user = userEvent.setup();
  const onKeyDown = vi.fn();
  const { unmount } = render(
    <Counter aria-label="Amount" defaultValue={1} onKeyDown={onKeyDown} />,
  );

  await user.click(input());
  await user.keyboard('{ArrowUp}');
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  expect(input()).toHaveValue('2');
  unmount();

  const { rerender } = render(
    <Counter aria-label="Amount" value={1} onChange={() => {}} />,
  );
  rerender(<Counter aria-label="Amount" value={7} onChange={() => {}} />);
  expect(input()).toHaveValue('7');

  rerender(<Counter aria-label="Amount" value="" onChange={() => {}} />);
  expect(input()).toHaveValue('');
});

test('<Counter /> chooses inputmode and pattern for integer, decimal, and negative ranges', () => {
  const { rerender, unmount } = render(<Counter aria-label="Amount" min={0} />);
  expect(input()).toHaveAttribute('inputmode', 'numeric');
  expect(input()).toHaveAttribute('pattern', '[0-9]*');

  rerender(<Counter aria-label="Amount" step={0.5} min={0} />);
  expect(input()).toHaveAttribute('inputmode', 'decimal');
  expect(input()).not.toHaveAttribute('pattern');
  unmount();

  // The number keypads on iPhones have no minus key.
  const negativeCases: Array<[string, Parameters<typeof Counter>[0]]> = [
    ['no min', {}],
    ['a min below 0', { min: -10 }],
    ['a min below 0 and a decimal step', { min: -10, step: 0.5 }],
  ];
  for (const [label, props] of negativeCases) {
    const { unmount: unmountCase } = render(
      <Counter aria-label="Amount" {...props} />,
    );
    expect(input(), label).toHaveAttribute('inputmode', 'text');
    expect(input(), label).not.toHaveAttribute('pattern');
    unmountCase();
  }
});

test('<Counter /> buttons move focus to the input only on devices without touch', async () => {
  const user = userEvent.setup();
  const spy = vi.spyOn(document, 'createEvent').mockImplementation(() => {
    throw new Error('Not supported');
  });

  try {
    const { unmount } = render(<Controlled />);
    await user.click(screen.getByRole('button', { name: 'Increase' }));
    expect(input()).toHaveValue('1');
    expect(input()).toHaveFocus();
    unmount();
  } finally {
    spy.mockRestore();
  }

  render(<Controlled />);
  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveValue('1');
  expect(input()).not.toHaveFocus();
});

test('<Counter /> sets container id, ARIA limits, and keeps error, disabled, and readOnly state on the right elements', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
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
  unmount();

  const { unmount: unmountNoLimits } = render(
    <Counter aria-label="Guests" defaultValue={1} />,
  );
  const field = screen.getByRole('spinbutton', { name: 'Guests' });
  expect(field).not.toHaveAttribute('aria-valuemin');
  expect(field).not.toHaveAttribute('aria-valuemax');
  expect(field).not.toHaveAttribute('min');
  expect(field).not.toHaveAttribute('max');
  expect(field).not.toBeInvalid();
  unmountNoLimits();

  const { unmount: unmountReadOnly } = render(
    <Counter aria-label="Amount" defaultValue={5} min={1} max={9} readOnly />,
  );
  expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();
  unmountReadOnly();

  render(<Controlled id="amount" error disabled />);
  const container = document.getElementById('amount-container')!;
  expect(input()).toHaveAttribute('id', 'amount');
  expect(container).toContainElement(input());
  // A div with no role can not be invalid or disabled, and is not a tab stop.
  expect(container).not.toHaveAttribute('aria-invalid');
  expect(container).not.toHaveAttribute('aria-disabled');
  expect(container).not.toHaveAttribute('tabindex');
  expect(container).toHaveAttribute('data-error', 'true');
  expect(input()).toHaveAttribute('aria-invalid', 'true');
  expect(input()).toBeDisabled();
});

test('<Counter /> shows numbers with the locale decimal mark', async () => {
  const user = userEvent.setup();
  const cases: Array<[string | undefined, string]> = [
    ['nb-NO', '2,5'],
    [undefined, '2.5'],
  ];

  for (const [locale, shown] of cases) {
    const { unmount } = render(
      <LocaleProvider locale={locale}>
        <Counter aria-label="Amount" />
      </LocaleProvider>,
    );
    await user.type(input(), '1,5');
    await user.click(screen.getByRole('button', { name: 'Increase' }));
    expect(input(), `locale ${locale ?? 'default'}`).toHaveValue(shown);
    expect(input(), `locale ${locale ?? 'default'}`).toHaveAttribute(
      'aria-valuenow',
      '2.5',
    );
    unmount();
  }
});

test('<Counter /> resets value and aria-valuenow only when its own form resets', async () => {
  const user = userEvent.setup();
  const { unmount } = render(
    <form>
      <Counter aria-label="Amount" defaultValue={2} />
      <button type="reset">Reset</button>
    </form>,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  expect(input()).toHaveValue('3');
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(input()).toHaveValue('2'));
  expect(input()).toHaveAttribute('aria-valuenow', '2');
  unmount();

  render(
    <>
      <form>
        <Counter aria-label="Amount" defaultValue={2} />
      </form>
      <form>
        <button type="reset">Reset</button>
      </form>
    </>,
  );

  await user.click(screen.getByRole('button', { name: 'Increase' }));
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  await new Promise((resolve) => setTimeout(resolve));
  expect(input()).toHaveValue('3');
});
