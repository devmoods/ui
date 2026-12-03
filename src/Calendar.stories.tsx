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
  const [value, setValue] = useState<DateRange | null>(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const day = today.getDate();
    return {
      start: new Date(year, month, day - 2),
      end: new Date(year, month, day + 3),
    };
  });

  return (
    <Stack spacing="m">
      <Intro>
        The first click sets the start. Then click the same day or a later day
        to set the end, or an earlier day to move the start. When the range has
        an end, the next click starts a new range.
      </Intro>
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
      <Intro>
        Only the five days before and after today can be picked. Use
        isDateDisabled to turn off other days, like weekends.
      </Intro>
      <Calendar value={value} onChange={setValue} minDate={min} maxDate={max} />
      <div>Selected within range: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}
