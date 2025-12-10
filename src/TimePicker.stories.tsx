import { useState } from 'react';

import { Stack } from './Layout';
import { TimePicker } from './TimePicker';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = useState<string | null>('09:30');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Meeting time"
        value={value}
        onChange={setValue}
        step={300}
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function WithConstraints() {
  const [value, setValue] = useState<string | null>(null);

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Office hours"
        value={value}
        onChange={setValue}
        min="09:00"
        max="17:00"
        step={900}
        placeholder="Select a time"
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}
