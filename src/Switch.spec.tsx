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
