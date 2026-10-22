'use client';

import { Calendar, DateRangeCalendar, Stack } from '@devmoods/ui';

export function Calendars() {
  return (
    <Stack padding="m" spacing="l">
      <Calendar />
      <DateRangeCalendar />
    </Stack>
  );
}
