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

export function Locales() {
  const [value, setValue] = useState('');
  return (
    <Stack>
      <p>
        The field reads numbers the way the locale writes them, from the{' '}
        <code>locale</code> prop or <code>LocaleProvider</code>. Type{' '}
        <code>1 234,5</code> in Norwegian or <code>1,234.5</code> in English.
        Leave the field to see the number written back without groups.{' '}
        <code>onChange</code> gives the same value in every locale.
      </p>
      <NumberInput
        label="Beløp (nb)"
        locale="nb"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <NumberInput
        label="Amount (en-US)"
        locale="en-US"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <NumberInput
        label="Betrag (de)"
        locale="de"
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <p>Value: {value === '' ? "''" : value}</p>
    </Stack>
  );
}
