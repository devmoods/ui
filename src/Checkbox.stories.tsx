import { Checkbox, useCheckboxState } from './Checkbox';

export const category = 'forms';

export function Basic() {
  const checkboxState = useCheckboxState();
  return (
    <div>
      <Checkbox {...checkboxState}>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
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
