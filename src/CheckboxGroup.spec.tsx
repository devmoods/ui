import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Checkbox } from './Checkbox';
import {
  CheckboxGroup,
  InlineCheckboxGroupLayout,
  StandardCheckboxGroupLayout,
  useCheckboxGroupState,
} from './CheckboxGroup';
import { Switch } from './Switch';

test('a disabled option stays disabled inside an enabled group', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}}>
      <Checkbox value="cheese">Cheese</Checkbox>
      <Checkbox value="ham" disabled>
        Ham
      </Checkbox>
      <Switch value="extra" disabled>
        Extra
      </Switch>
    </CheckboxGroup>,
  );

  expect(screen.getByLabelText('Cheese')).toBeEnabled();
  expect(screen.getByLabelText('Ham')).toBeDisabled();
  expect(screen.getByLabelText('Extra')).toBeDisabled();
});

test('a disabled group disables all options', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}} disabled>
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByLabelText('Cheese')).toBeDisabled();
});

function StatefulGroup({
  as = StandardCheckboxGroupLayout,
}: {
  as?: typeof InlineCheckboxGroupLayout;
}) {
  const state = useCheckboxGroupState(['cheese']);
  return (
    <>
      <CheckboxGroup name="toppings" aria-label="Toppings" as={as} {...state}>
        <Checkbox value="cheese">Cheese</Checkbox>
        <Checkbox value="ham">Ham</Checkbox>
      </CheckboxGroup>
      <output>{state.value.join(',')}</output>
    </>
  );
}

test('checking and unchecking options updates the value', async () => {
  const user = userEvent.setup();
  render(<StatefulGroup />);

  expect(screen.getByRole('group', { name: 'Toppings' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('cheese');

  await user.click(screen.getByLabelText('Ham'));
  expect(screen.getByLabelText('Ham')).toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent('cheese,ham');

  await user.click(screen.getByLabelText('Cheese'));
  expect(screen.getByLabelText('Cheese')).not.toBeChecked();
  expect(screen.getByRole('status')).toHaveTextContent(/^ham$/);
});

test('the inline layout shows the options in a group', () => {
  render(<StatefulGroup as={InlineCheckboxGroupLayout} />);

  expect(screen.getByRole('group', { name: 'Toppings' })).toContainElement(
    screen.getByLabelText('Ham'),
  );
});

test('an error marks the group', () => {
  render(
    <CheckboxGroup name="toppings" value={[]} onChange={() => {}} error>
      <Checkbox value="cheese">Cheese</Checkbox>
    </CheckboxGroup>,
  );

  expect(screen.getByRole('group')).toHaveAttribute('data-error', 'true');
});
