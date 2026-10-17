import { render, screen } from '@testing-library/react';

import { Checkbox } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';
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
