'use client';

import { Calendar, DateRangeCalendar } from '@devmoods/ui';

// A week that starts on a Friday, as Samoa had no Friday 30 December 2011.
export default function Page() {
  return (
    <main>
      <div data-testid="One day">
        <Calendar locale="en" weekStartsOn={5} />
      </div>
      <div data-testid="Two days">
        <DateRangeCalendar locale="en" weekStartsOn={5} />
      </div>
    </main>
  );
}
