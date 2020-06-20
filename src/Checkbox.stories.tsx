import React from 'react';
import { Checkbox, useCheckboxState } from './Checkbox';

export default {
  title: 'Checkbox',
  component: Checkbox
};

export function Basic() {
  const [checked, onChange] = useCheckboxState();
  return (
    <>
      <Checkbox label="I accept the terms" checked />
      <Checkbox
        label="I accept the terms"
        checked={checked}
        onChange={onChange}
      />
      <Checkbox label="I accept the terms" checked disabled />
    </>
  );
}
