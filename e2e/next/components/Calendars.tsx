'use client';

import { Calendar, DatePicker, DateRangeCalendar, Stack } from '@devmoods/ui';

export function Calendars() {
  return (
    <Stack padding="m" spacing="l">
      <Calendar />
      <DateRangeCalendar />
      <DatePicker label="Date" />
    </Stack>
  );
}
