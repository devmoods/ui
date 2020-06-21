import React, { useState } from 'react';
import { RadioGroup, Radio } from './RadioGroup';
import { action } from '@storybook/addon-actions';

export default {
  title: 'RadioGroup',
  component: RadioGroup
};

export function Basic() {
  const [value, setValue] = useState<string>();
  return (
    <>
      <RadioGroup
        name="input"
        value={value}
        onChange={e => setValue(e.target.value)}
        disabled
      >
        <Radio label="First" value="first" />
        <Radio label="Second" value="second" />
        <Radio label="Third" value="third" />
      </RadioGroup>
    </>
  );
}
