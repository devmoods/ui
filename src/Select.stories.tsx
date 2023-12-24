import * as React from 'react';

import { Select } from './Select';

export const category = 'forms';

const options: [string, string][] = ['A', 'B', 'C', 'D', 'E'].map((c) => [
  c,
  `Option ${c}`,
]);

options.push(['K', 'A Very Long Label That must be dealt with']);

export function Basic() {
  const [value, setValue] = React.useState<string>();

  return (
    <div style={{ maxWidth: 300 }}>
      <Select
        value={value}
        onChange={(e) => setValue(e.currentTarget.value)}
        placeholder="Select something"
      >
        {options.map(([optionValue, label]) => (
          <option key={optionValue} value={optionValue}>
            {label}
          </option>
        ))}
      </Select>
    </div>
  );
}
