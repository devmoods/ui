import { useState } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { NumberInput } from './NumberInput';

export const category = 'forms';

export function Basic() {
  return (
    <Stack>
      <NumberInput label="Price" hint="In kroner" />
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
      <NumberInput
        label="Quantity"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <p>Value: {value}</p>

      <Button style={{ alignSelf: 'start' }} onClick={() => setValue('3')}>
        Set to 3
      </Button>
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
