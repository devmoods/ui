'use client';

import {
  Button,
  Checkbox,
  Counter,
  DatePicker,
  DateRangePicker,
  NumberInput,
  Stack,
  Switch,
  TimePicker,
} from '@devmoods/ui';
import { type MouseEvent, useState } from 'react';

// A search form with no state in the app. The browser puts the fields in the
// URL. Checked in tests/form-values.spec.ts.
export function FormValues() {
  return (
    <Stack as="form" spacing="m">
      <DatePicker
        label="Day"
        name="day"
        // Made here and not in the Server Component, so it is the same day on
        // the server and in the browser, in any time zone.
        defaultValue={new Date(2026, 9, 20)}
        required
      />
      <TimePicker label="Time" name="time" defaultValue="14:30" />
      <DateRangePicker label="Period" startName="from" endName="to" />
      <NumberInput label="Price" name="price" defaultValue={1.5} />
      <Counter label="Weight" name="weight" defaultValue={2.5} step={0.5} />
      <Button type="submit">Search</Button>
      <Button type="reset">Reset</Button>
    </Stack>
  );
}

// The browser rolls back a canceled label click after the input handler.
export function OptionForm() {
  const [cancel, setCancel] = useState(false);
  const [changes, setChanges] = useState(0);
  const handlers = {
    onClick(event: MouseEvent<HTMLInputElement>) {
      if (cancel) {
        event.preventDefault();
      }
    },
    onChange: () => setChanges((count) => count + 1),
  };

  return (
    <Stack as="form" aria-label="Options">
      <Checkbox name="email" {...handlers}>
        Email
      </Checkbox>
      <Switch name="sync" {...handlers}>
        Sync
      </Switch>
      <Button type="button" onClick={() => setCancel(!cancel)}>
        {cancel ? 'Allow changes' : 'Cancel changes'}
      </Button>
      <output aria-label="Changes">{changes}</output>
    </Stack>
  );
}
