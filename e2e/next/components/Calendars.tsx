'use client';

import {
  Button,
  Calendar,
  DatePicker,
  DateRangeCalendar,
  DateRangePicker,
  Stack,
} from '@devmoods/ui';
import { useState } from 'react';

export function Calendars() {
  const [clicks, setClicks] = useState(0);
  // Controlled, so a typed date moves the calendar to its day.
  const [date, setDate] = useState<Date | null>(null);

  return (
    <Stack padding="m" spacing="l">
      <Calendar />
      <DateRangeCalendar />
      <DatePicker label="Date" value={date} onChange={setDate} />
      {/* Below the input and to the right, where an open popup must not
          take its clicks. */}
      <Button
        style={{ alignSelf: 'flex-end' }}
        onClick={() => setClicks((count) => count + 1)}
      >
        Clicked {clicks}
      </Button>
      <DateRangePicker
        label="Period"
        defaultValue={{
          start: new Date(2026, 9, 17),
          end: new Date(2026, 9, 20),
        }}
        clearable
      />
      <div data-testid="caption-parent">
        <Calendar
          aria-label="Delivery day"
          caption="We deliver on weekdays between eight and four, and send a text message the day before, so someone can be home to take the package. Booking reference: DLV-2026-00000000000000000000000000000000000000."
        />
      </div>
    </Stack>
  );
}
