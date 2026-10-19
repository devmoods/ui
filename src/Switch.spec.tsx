import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Switch, useSwitchState } from './Switch';

function StatefulSwitch() {
  const state = useSwitchState(true);
  return <Switch {...state}>Dark mode</Switch>;
}

test('<Switch /> toggles with useSwitchState', async () => {
  const user = userEvent.setup();
  render(<StatefulSwitch />);
  const input = screen.getByRole('checkbox', { name: 'Dark mode' });

  expect(input).toBeChecked();
  await user.click(input);
  expect(input).not.toBeChecked();
});

test('<Switch error /> is marked as invalid', () => {
  const { rerender } = render(<Switch error>Dark mode</Switch>);

  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');

  rerender(<Switch>Dark mode</Switch>);
  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
});

test('<Switch disabled /> can not be used', () => {
  render(<Switch disabled>Dark mode</Switch>);

  expect(screen.getByRole('checkbox')).toBeDisabled();
});

test('<Switch description /> describes the switch, and the label names it', async () => {
  const user = userEvent.setup();
  render(
    <>
      <p id="extra">Sent by email.</p>
      <Switch description="Every Sunday" aria-describedby="extra">
        Weekly summary
      </Switch>
    </>,
  );
  const input = screen.getByRole('checkbox', { name: 'Weekly summary' });

  // The user's own aria-describedby is kept.
  expect(input).toHaveAccessibleDescription('Sent by email. Every Sunday');

  // A tap on the description flips the switch too.
  await user.click(screen.getByText('Every Sunday'));
  expect(input).toBeChecked();
});

test('two Switches with a description do not share ids', () => {
  render(
    <>
      <Switch description="One">A</Switch>
      <Switch description="Two">B</Switch>
    </>,
  );

  expect(
    screen.getByRole('checkbox', { name: 'A' }),
  ).toHaveAccessibleDescription('One');
  expect(
    screen.getByRole('checkbox', { name: 'B' }),
  ).toHaveAccessibleDescription('Two');
});

test('<Switch aria-label /> keeps its own name with a description', () => {
  render(
    <Switch aria-label="Summary" description="Every Sunday">
      Weekly summary
    </Switch>,
  );

  expect(screen.getByRole('checkbox', { name: 'Summary' })).toBeInTheDocument();
});

test('<Switch labelPosition="start" /> puts the label before the toggle', () => {
  const { container, rerender } = render(<Switch>Dark mode</Switch>);
  const label = container.querySelector('label')!;

  expect(label).toHaveAttribute('data-label-position', 'end');

  rerender(<Switch labelPosition="start">Dark mode</Switch>);
  expect(label).toHaveAttribute('data-label-position', 'start');
  expect(
    screen.getByRole('checkbox', { name: 'Dark mode' }),
  ).toBeInTheDocument();
});
