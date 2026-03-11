import { Panel, Stack, Switch, useSwitchState } from '.';

import { Checkbox, useCheckboxState } from './Checkbox';

export const category = 'forms';

export function Basic() {
  const checkboxState = useCheckboxState();
  const indeterminate = useSwitchState(false);

  return (
    <Stack>
      <Panel>
        <Switch {...indeterminate}>
          <code>indeterminate</code>
        </Switch>
      </Panel>

      <Checkbox
        {...checkboxState}
        indeterminate={checkboxState.checked && indeterminate.checked}
      >
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </Stack>
  );
}

export function Disabled() {
  const checkboxState = useCheckboxState(true);
  return (
    <div>
      <Checkbox {...checkboxState} disabled>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
  );
}
