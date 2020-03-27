import React from 'react';
import { Checkbox, useCheckbox } from './Checkbox';

export default {
  title: 'Checkbox',
  component: Checkbox
};

export function Basic() {
  const [checked, onChange] = useCheckbox();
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
