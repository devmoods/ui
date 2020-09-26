import * as React from 'react';

import { InlineRadioGroupLayout, Radio, RadioGroup } from './RadioGroup';

export default {
  title: 'RadioGroup',
  component: RadioGroup
};

export const API = () => {
  const [value, setValue] = React.useState<string>();
  return (
    <RadioGroup
      name="input"
      value={value}
      onChange={e => setValue(e.target.value)}
      disabled={false}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
};

export function Basic() {
  const [value, setValue] = React.useState<string>();
  return (
    <RadioGroup
      name="input"
      value={value}
      onChange={e => setValue(e.target.value)}
      disabled={false}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function Inline() {
  const [value, setValue] = React.useState<string>();
  return (
    <RadioGroup
      as={InlineRadioGroupLayout}
      name="input"
      value={value}
      onChange={e => setValue(e.target.value)}
      disabled={false}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}
