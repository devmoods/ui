'use client';

import { Picker, Stack } from '@devmoods/ui';
import { useState } from 'react';

// Enough options for the search field, and for the list to scroll.
const options = Array.from({ length: 40 }, (_, index) => ({
  value: `option-${index + 1}`,
  label: `Option ${index + 1}`,
}));

// Pickers in a real browser. tests/picker.spec.ts taps options in the sheet
// on a phone, also in WebKit, which moves focus in its own way on a tap.
export default function Page() {
  const [value, setValue] = useState<string | null>('option-2');
  const [values, setValues] = useState<string[]>(['option-1']);
  return (
    <Stack padding="m" spacing="m">
      <Picker
        label="Option"
        options={options}
        value={value}
        onChange={setValue}
      />
      <output aria-label="Chosen">{value}</output>
      <Picker
        label="Options"
        multiple
        options={options}
        value={values}
        onChange={setValues}
      />
      <output aria-label="Chosen options">{values.join(',')}</output>
    </Stack>
  );
}
