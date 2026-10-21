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

export function Uncontrolled() {
  return (
    <Stack>
      <NumberInput label="Amount" defaultValue="1,5" />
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

export function NegativeNumbers() {
  const [value, setValue] = useState('');
  return (
    <Stack>
      <NumberInput
        label="Adjustment"
        min={-100}
        max={0}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        hint="Enter a negative amount, such as -12.5"
      />
      <p>Value: {value}</p>
    </Stack>
  );
}
