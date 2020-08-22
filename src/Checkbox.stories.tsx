import * as React from 'react';

import { Checkbox, useCheckboxState } from './Checkbox';

export default {
  title: 'Checkbox',
  component: Checkbox
};

export function Basic() {
  const [checked, onChange] = useCheckboxState();
  return (
    <>
      <Checkbox checked={checked} onChange={onChange}>
        I accept the terms
      </Checkbox>
    </>
  );
}
