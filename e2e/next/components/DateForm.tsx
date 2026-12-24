'use client';

import {
  Button,
  DatePicker,
  DateRangePicker,
  Stack,
  TimePicker,
} from '@devmoods/ui';

// A search form with no state in the app. The browser puts the fields in the
// URL. Checked in tests/date-form.spec.ts.
export function DateForm() {
  return (
    <Stack as="form" spacing="m">
      <DatePicker
        label="Day"
        name="day"
        submitFormat="iso"
        // Made here and not in the Server Component, so it is the same day on
        // the server and in the browser, in any time zone.
        defaultValue={new Date(2026, 9, 20)}
        required
      />
      <TimePicker
        label="Time"
        name="time"
        submitFormat="iso"
        defaultValue="14:30"
      />
      <DateRangePicker label="Period" startName="from" endName="to" />
      <Button type="submit">Search</Button>
      <Button type="reset">Reset</Button>
    </Stack>
  );
}
