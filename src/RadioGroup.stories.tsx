import * as React from 'react';

import { Stack } from './Layout';
import { Radio, RadioGroup } from './RadioGroup';

export const category = 'forms';

export const API = () => {
  const name = React.useId();
  const [value, setValue] = React.useState<string>('first');
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
};

export function Basic() {
  const name = React.useId();
  const [value, setValue] = React.useState<string>();
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled={false}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function Disabled() {
  const name = React.useId();
  const [value, setValue] = React.useState<string>('first');
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function Inline() {
  const name = React.useId();
  const [value, setValue] = React.useState<string>();
  return (
    <RadioGroup
      as={Stack}
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled={false}
      horizontal
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function ToggleGroup() {
  const name = React.useId();
  const [value, setValue] = React.useState<string>();
  return (
    <div style={{ width: 140 }}>
      <RadioGroup
        as={Stack}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={false}
        horizontal
        variant="toggleGroup"
      >
        <Radio value="kmh">km/h</Radio>
        <Radio value="mph">mph</Radio>
      </RadioGroup>
    </div>
  );
}
