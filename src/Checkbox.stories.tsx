import * as React from 'react';

import { Checkbox, useCheckboxState } from './Checkbox';

export function Basic() {
  const checkboxState = useCheckboxState();
  return (
    <div style={{ width: 300 }}>
      <Checkbox {...checkboxState}>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
  );
}

export function Disabled() {
  const checkboxState = useCheckboxState(true);
  return (
    <div style={{ width: 300 }}>
      <Checkbox {...checkboxState} disabled>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
  );
}
