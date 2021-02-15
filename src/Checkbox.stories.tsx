import * as React from 'react';

import { Checkbox, useCheckboxState } from './Checkbox';

export default {
  title: 'Checkbox',
  component: Checkbox
};

export function Basic() {
  const [checked, onChange] = useCheckboxState();
  return (
    <div style={{ width: 300 }}>
      <Checkbox checked={checked} onChange={onChange}>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
  );
}

export function Disabled() {
  const [checked, onChange] = useCheckboxState(true);
  return (
    <div style={{ width: 300 }}>
      <Checkbox checked={checked} onChange={onChange} disabled>
        I accept the terms bladi bladi, maybe this is too long or what
      </Checkbox>
    </div>
  );
}
