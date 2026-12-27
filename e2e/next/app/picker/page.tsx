'use client';

import { Picker, Stack } from '@devmoods/ui';
import { useState } from 'react';

// Enough options for the search field, and for the list to scroll.
const options = Array.from({ length: 40 }, (_, index) => ({
  value: `option-${index + 1}`,
  label: `Option ${index + 1}`,
}));

// Each group is longer than the list, so its heading sticks to the top.
const groupedOptions = options.map((option, index) => ({
  ...option,
  group: index < 20 ? 'First group' : 'Second group',
}));

// A server that takes a moment, and fails the first search for "broken".
let failed = false;

async function searchOptions(search: string) {
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (search === 'broken' && !failed) {
    failed = true;
    throw new Error('No network');
  }
  return search === 'broken'
    ? options.slice(0, 1)
    : options.filter(({ label }) => label.includes(search));
}

// Pickers in a real browser. tests/picker.spec.ts taps options in the sheet
// on a phone, also in WebKit, which moves focus in its own way on a tap.
export default function Page() {
  const [value, setValue] = useState<string | null>('option-2');
  const [values, setValues] = useState<string[]>(['option-1']);
  const [loaded, setLoaded] = useState<string | null>('option-3');
  const [grouped, setGrouped] = useState<string | null>(null);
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
      <Picker
        label="From server"
        options={searchOptions}
        selectedOptions={options.slice(2, 3)}
        value={loaded}
        onChange={setLoaded}
      />
      <output aria-label="Chosen from server">{loaded}</output>
      <Picker
        label="In groups"
        options={groupedOptions}
        value={grouped}
        onChange={setGrouped}
      />
    </Stack>
  );
}
