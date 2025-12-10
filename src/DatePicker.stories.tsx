import { useState } from 'react';

import { DatePicker } from './DatePicker';
import { Stack } from './Layout';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = useState<Date | null>(new Date());

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker label="Date" value={value} onChange={setValue} />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}

export function WithLimits() {
  const today = new Date();
  const [value, setValue] = useState<Date | null>(today);

  const min = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 7,
  );
  const max = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 7,
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker
        label="Within two weeks"
        value={value}
        onChange={setValue}
        minDate={min}
        maxDate={max}
      />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}
