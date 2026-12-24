import styles from './Switch.module.scss';

import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { CheckboxGroup } from './CheckboxGroup';
import { HapticsProvider } from './haptics';
import { Switch, useSwitchState } from './Switch';

function StatefulSwitch() {
  const state = useSwitchState(true);
  return <Switch {...state}>Dark mode</Switch>;
}

test('<Switch /> toggles with useSwitchState', async () => {
  const user = userEvent.setup();
  render(<StatefulSwitch />);
  const input = screen.getByRole('switch', { name: 'Dark mode' });

  expect(input).toBeChecked();

  await user.click(input);

  expect(input).not.toBeChecked();
});

test('<Switch error /> is marked as invalid', () => {
  const { rerender } = render(<Switch error>Dark mode</Switch>);

  expect(screen.getByRole('switch')).toHaveAttribute('aria-invalid', 'true');

  rerender(<Switch>Dark mode</Switch>);

  expect(screen.getByRole('switch')).toHaveAttribute('aria-invalid', 'false');
});

test('<Switch disabled /> can not be used', () => {
  render(<Switch disabled>Dark mode</Switch>);

  expect(screen.getByRole('switch')).toBeDisabled();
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
  const input = screen.getByRole('switch', { name: 'Weekly summary' });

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

  expect(screen.getByRole('switch', { name: 'A' })).toHaveAccessibleDescription(
    'One',
  );
  expect(screen.getByRole('switch', { name: 'B' })).toHaveAccessibleDescription(
    'Two',
  );
});

test('<Switch aria-label /> keeps its own name with a description', () => {
  render(
    <Switch aria-label="Summary" description="Every Sunday">
      Weekly summary
    </Switch>,
  );

  expect(screen.getByRole('switch', { name: 'Summary' })).toBeInTheDocument();
});

test('<Switch labelPosition="start" /> puts the label before the toggle', () => {
  const { container, rerender } = render(<Switch>Dark mode</Switch>);
  const label = container.querySelector('label')!;

  expect(label).toHaveAttribute('data-label-position', 'end');

  rerender(<Switch labelPosition="start">Dark mode</Switch>);

  expect(label).toHaveAttribute('data-label-position', 'start');
  expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeInTheDocument();
});

test('<Switch /> keeps its own aria-invalid, and error wins over it', () => {
  render(
    <>
      <Switch error aria-invalid={false}>
        Alone, error
      </Switch>
      <CheckboxGroup name="settings" value={[]} onChange={() => {}}>
        <Switch value="email" aria-invalid>
          In a group, aria-invalid
        </Switch>
        <Switch value="sms">In a group</Switch>
      </CheckboxGroup>
    </>,
  );
  const invalid = (name: string) =>
    screen.getByRole('switch', { name }).getAttribute('aria-invalid');

  expect(invalid('Alone, error')).toBe('true');
  expect(invalid('In a group, aria-invalid')).toBe('true');
  expect(invalid('In a group')).toBe('false');
});

// The default CheckboxGroup layout has no gap between rows on touch
// screens, so a Switch in a group gets padding of its own there.
test('<Switch /> in a CheckboxGroup is marked, and a Switch alone is not', () => {
  render(
    <>
      <CheckboxGroup name="alerts" value={[]} onChange={() => {}}>
        <Switch value="email" description="A summary each day">
          Email
        </Switch>
      </CheckboxGroup>
      <Switch>Dark mode</Switch>
    </>,
  );

  expect(screen.getByText('Email').closest('label')).toHaveClass(
    styles.inGroup,
  );
  expect(screen.getByText('Dark mode').closest('label')).not.toHaveClass(
    styles.inGroup,
  );
});

test('<Switch /> is a native switch, so iOS ticks when it is toggled', () => {
  render(<Switch>Wi-Fi</Switch>);

  expect(screen.getByRole('switch')).toHaveAttribute('switch', '');
});

test('<Switch /> ticks with the HapticsProvider when the user toggles it', async () => {
  const user = userEvent.setup();
  const haptic = vi.fn();
  const onChange = vi.fn();
  render(
    <HapticsProvider haptic={haptic}>
      <Switch onChange={onChange}>Wi-Fi</Switch>
    </HapticsProvider>,
  );
  const input = screen.getByRole('switch', { name: 'Wi-Fi' });

  // Not the native switch too, or iOS ticks twice.
  expect(input).not.toHaveAttribute('switch');

  await user.click(input);

  expect(input).toBeChecked();
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(haptic).toHaveBeenCalledExactlyOnceWith('selection');
});

test('<Switch /> does not tick when its onChange stops the change in a group', async () => {
  const user = userEvent.setup();
  const haptic = vi.fn();
  const onGroupChange = vi.fn();
  render(
    <HapticsProvider haptic={haptic}>
      <CheckboxGroup name="radios" value={[]} onChange={onGroupChange}>
        <Switch value="wifi" onChange={(e) => e.preventDefault()}>
          Wi-Fi
        </Switch>
        <Switch value="bluetooth">Bluetooth</Switch>
      </CheckboxGroup>
    </HapticsProvider>,
  );

  await user.click(screen.getByRole('switch', { name: 'Wi-Fi' }));

  expect(onGroupChange).not.toHaveBeenCalled();
  expect(haptic).not.toHaveBeenCalled();

  await user.click(screen.getByRole('switch', { name: 'Bluetooth' }));

  expect(onGroupChange).toHaveBeenCalledTimes(1);
  expect(haptic).toHaveBeenCalledExactlyOnceWith('selection');
});

test('<Switch /> uses only phrasing elements inside its label', () => {
  const { container } = render(
    <Switch description="Every Sunday">Weekly summary</Switch>,
  );
  const label = container.querySelector('label')!;

  expect(label.querySelector('div, p')).toBeNull();
});
