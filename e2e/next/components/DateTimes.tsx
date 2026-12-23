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

// The clocks in Oslo go back at 01:00 UTC, so it is 02:10 for the second
// time that night.
const secondTenPastTwo = new Date('2026-10-25T01:10:00Z');
const firstQuarterToThree = new Date('2026-10-25T00:45:00Z');
const secondQuarterPastTwo = new Date('2026-10-25T01:15:00Z');

// Shows the exact moment, as two moments can have the same text.
function Night() {
  const [value, setValue] = useState<Date | null>(null);

  return (
    <>
      <DateTimePicker
        label="Night"
        value={value}
        onChange={setValue}
        min={new Date('2026-01-01T00:00:00Z')}
      />
      <DateTimePicker
        label="Late night"
        value={value}
        onChange={setValue}
        min={secondTenPastTwo}
      />
      <DateTimePicker
        label="From the first 02:45"
        value={value}
        onChange={setValue}
        min={firstQuarterToThree}
      />
      <DateTimePicker
        label="To the second 02:15"
        value={value}
        onChange={setValue}
        max={secondQuarterPastTwo}
      />
      <output aria-label="Moment">{value?.toISOString() ?? 'null'}</output>
    </>
  );
}

// Checked in tests/date-time.spec.ts.
export function DateTimes() {
  const [value, setValue] = useState<Date | null>(null);
  const [sent, setSent] = useState('');
  const [changes, setChanges] = useState<string[]>([]);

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
            onChange={(next) => {
              setValue(next);
              setChanges((old) => [
                ...old,
                next ? `${next.getDate()}. ${next.getHours()}` : 'null',
              ]);
            }}
            min={new Date(2026, 9, 20, 14, 30)}
            clearable
          />
          <Button type="submit">Save</Button>
          <output aria-label="Sent">{sent}</output>
          <output aria-label="Changes">{changes.join(', ')}</output>
        </Stack>
      </form>
      <DateTimePicker
        label="Saved"
        value={new Date(2026, 9, 20, 14, 30)}
        use12Hour
      />
      <Night />
      <ThemeScope theme={dense}>
        <Stack horizontal spacing="s" id="dense-row">
          <DatePicker aria-label="Day" value={null} />
          <DateTimePicker aria-label="Dense" value={null} clearable />
        </Stack>
      </ThemeScope>
    </Stack>
  );
}
