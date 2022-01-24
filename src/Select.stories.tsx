import * as React from 'react';

import { Select, SelectOption } from './Select';

export function Basic() {
  const [value, setValue] = React.useState<string>();
  const options: SelectOption[] = ['A', 'B', 'C', 'D', 'E'].map(c => [
    c,
    `Option ${c}`
  ]);

  options.push(['K', 'A Very Long Label That must be dealt with']);

  return (
    <div style={{ maxWidth: 300 }}>
      <Select
        options={options}
        value={value}
        onChange={e => setValue(e.currentTarget.value)}
      />
    </div>
  );
}
