'use client';

import {
  Button,
  Calendar,
  DatePicker,
  DateRangeCalendar,
  Stack,
} from '@devmoods/ui';
import { useState } from 'react';

export function Calendars() {
  const [clicks, setClicks] = useState(0);

  return (
    <Stack padding="m" spacing="l">
      <Calendar />
      <DateRangeCalendar />
      <DatePicker label="Date" />
      {/* Below the input and to the right, where an open popup must not
          take its clicks. */}
      <Button
        style={{ alignSelf: 'flex-end' }}
        onClick={() => setClicks((count) => count + 1)}
      >
        Clicked {clicks}
      </Button>
      <div data-testid="caption-parent">
        <Calendar
          aria-label="Delivery day"
          caption="We deliver on weekdays between eight and four, and send a text message the day before, so someone can be home to take the package. Booking reference: DLV-2026-00000000000000000000000000000000000000."
        />
      </div>
    </Stack>
  );
}
