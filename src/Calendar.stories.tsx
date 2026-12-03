import { useState } from 'react';

import { Calendar, DateRangeCalendar, type DateRange } from './Calendar';
import { Stack } from './Layout';
import { Intro } from './storybook/Playground';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = useState<Date | null>(new Date());

  return (
    <Stack spacing="m">
      <Intro>
        Change month with the arrow buttons, Page Up and Page Down, or on a
        touch screen by swiping the days left or right. With the keyboard, Enter
        or Space on an arrow button keeps focus on it, so you can press it again
        to go on.
      </Intro>
      <Calendar value={value} onChange={setValue} />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}

export function Range() {
  const [value, setValue] = useState<DateRange | null>({
    start: null,
    end: null,
  });

  return (
    <Stack spacing="m">
      <DateRangeCalendar value={value} onChange={setValue} />
      <div>
        Range: {value?.start ? value.start.toDateString() : 'Start not set'}{' '}
        {' — '}
        {value?.end ? value.end.toDateString() : 'End not set'}
      </div>
    </Stack>
  );
}

export function WithMinMax() {
  const today = new Date();
  const [value, setValue] = useState<Date | null>(today);

  const min = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 5,
  );
  const max = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 5,
  );

  return (
    <Stack spacing="m">
      <Calendar value={value} onChange={setValue} minDate={min} maxDate={max} />
      <div>Selected within range: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}
