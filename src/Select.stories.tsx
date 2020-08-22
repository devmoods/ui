import { action } from '@storybook/addon-actions';
import React, { useState } from 'react';

import { Select, SelectOption } from './Select';

export default {
  title: 'Select',
  component: Select
};

export function Basic() {
  const [value, setValue] = useState<string>();
  const options: SelectOption[] = ['A', 'B', 'C', 'D', 'E'].map(c => [
    c,
    `Option ${c}`
  ]);

  return (
    <>
      <Select options={options}></Select>
    </>
  );
}
