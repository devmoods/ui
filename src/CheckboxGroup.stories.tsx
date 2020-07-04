import React, { useState } from 'react';
import { CheckboxGroup } from './CheckboxGroup';
import { Checkbox } from './Checkbox';
import { Stack } from './Layout';
import { useTokens } from './theme';

export default {
  title: 'CheckboxGroup',
  component: CheckboxGroup
};

export function Basic() {
  const [value, setValue] = useState<string[]>([]);
  const tokens = useTokens();
  return (
    <div
      style={{
        boxShadow: tokens.shadows.elevation1,
        padding: tokens.spacing.m,
        borderRadius: tokens.borderRadius.s
      }}
    >
      <CheckboxGroup name="values" value={value} onChange={setValue}>
        <Checkbox value="a">
          Value A <small>Most Popular</small>
        </Checkbox>

        <Stack horizontal alignItems="center">
          <Checkbox value="b">Value B</Checkbox>
          <Checkbox value="c">Value C</Checkbox>
        </Stack>
      </CheckboxGroup>

      {JSON.stringify(value, null, 2)}
    </div>
  );
}
