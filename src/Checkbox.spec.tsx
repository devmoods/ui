import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Checkbox, useCheckboxState } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';

function StatefulCheckbox() {
  const state = useCheckboxState();
  return <Checkbox {...state}>Accept</Checkbox>;
}

test('<Checkbox /> toggles with useCheckboxState', async () => {
  const user = userEvent.setup();
  render(<StatefulCheckbox />);
  const checkbox = screen.getByRole('checkbox', { name: 'Accept' });

  expect(checkbox).not.toBeChecked();
  await user.click(checkbox);
  expect(checkbox).toBeChecked();
  await user.click(checkbox);
  expect(checkbox).not.toBeChecked();
});

test('<Checkbox error /> is marked as invalid', () => {
  const { rerender } = render(<Checkbox error>Accept</Checkbox>);

  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'true');

  rerender(<Checkbox>Accept</Checkbox>);
  expect(screen.getByRole('checkbox')).toHaveAttribute('aria-invalid', 'false');
});

test('<Checkbox /> keeps className and style on the label', () => {
  render(
    <Checkbox className="custom" style={{ color: 'red' }}>
      Accept
    </Checkbox>,
  );
  const label = screen.getByText('Accept').closest('label')!;

  expect(label).toHaveClass('custom');
  expect(label.style.color).toBe('red');
});

test('<Checkbox /> inside a group gets name and checked from the group', () => {
  render(
    <CheckboxGroup name="fruits" value={['apple']} onChange={() => {}}>
      <Checkbox value="apple">Apple</Checkbox>
      <Checkbox value="pear">Pear</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByLabelText('Apple')).toBeChecked();
  expect(screen.getByLabelText('Apple')).toHaveAttribute('name', 'fruits');
  expect(screen.getByLabelText('Pear')).not.toBeChecked();
});
