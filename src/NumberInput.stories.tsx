import { useState } from 'react';

import { Stack } from './Layout';
import { NumberInput } from './NumberInput';

export const category = 'forms';

export function Basic() {
  return (
    <Stack>
      <NumberInput />
    </Stack>
  );
}

export function Controlled() {
  const [value, setValue] = useState('0');
  return (
    <Stack>
      <NumberInput value={value} onChange={(e) => setValue(e.target.value)} />
      <p>Value: {value}</p>

      <button onClick={() => setValue('3')}>Set external</button>
    </Stack>
  );
}
