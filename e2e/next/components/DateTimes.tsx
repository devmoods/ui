'use client';

import {
  Button,
  createTheme,
  DatePicker,
  DateTimePicker,
  Stack,
  ThemeScope,
} from '@devmoods/ui';
import { useState } from 'react';

// Fields that are lower than the buttons, like in the retro-os theme.
const dense = createTheme({
  colors: { formsPadding: '6px' },
  button: { height: { s: '32px', m: '44px', l: '52px' } },
});

// Checked in tests/date-time.spec.ts.
export function DateTimes() {
  const [value, setValue] = useState<Date | null>(null);
  const [sent, setSent] = useState('');

  return (
    <Stack padding="m" spacing="l">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSent(String(new FormData(event.currentTarget).get('at')));
        }}
      >
        <Stack spacing="m">
          <DateTimePicker
            label="Meeting"
            name="at"
            value={value}
            onChange={setValue}
            min={new Date(2026, 9, 20, 14, 30)}
            clearable
          />
          <Button type="submit">Save</Button>
          <output aria-label="Sent">{sent}</output>
        </Stack>
      </form>
      <DateTimePicker
        label="Saved"
        value={new Date(2026, 9, 20, 14, 30)}
        use12Hour
      />
      <ThemeScope theme={dense}>
        <Stack horizontal spacing="s" id="dense-row">
          <DatePicker aria-label="Day" value={null} />
          <DateTimePicker aria-label="Dense" value={null} clearable />
        </Stack>
      </ThemeScope>
    </Stack>
  );
}
