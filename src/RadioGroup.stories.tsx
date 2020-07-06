import React, { useState } from 'react';
import { RadioGroup, Radio } from './RadioGroup';

import { Stack } from './Layout';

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
        disabled={false}
      >
        <Stack spacing="s">
          <Radio value="first">First</Radio>
          <Radio value="second">Second</Radio>
          <Radio value="third">Third</Radio>
        </Stack>
      </RadioGroup>
    </>
  );
}
