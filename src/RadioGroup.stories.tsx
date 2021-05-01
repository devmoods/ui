import * as React from 'react';

import { InlineRadioGroupLayout, Radio, RadioGroup } from './RadioGroup';

export const API = () => {
  const [value, setValue] = React.useState<string>('first');
  return (
    <RadioGroup
      name="input-1"
      value={value}
      onChange={e => setValue(e.target.value)}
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
      name="input-2"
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
      name="input-3"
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
