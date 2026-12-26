import styles from './Calendar.stories.module.scss';

import { useId, useState } from 'react';

import { Button } from './Button';
import { Calendar, DateRangeCalendar, type DateRange } from './Calendar';
import { Card } from './Card';
import { Stack } from './Layout';
import { Money } from './Money';
import { Radio, RadioGroup } from './RadioGroup';

export const category = 'forms';

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function today() {
  return addDays(new Date(), 0);
}

const longDate = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

const TIMES = ['09:00', '10:00', '11:30', '13:00', '14:30', '16:00'];

// Some times are taken. Which ones depends on the day, so each day looks
// a little different.
function freeTimes(date: Date) {
  return TIMES.filter((_, index) => (date.getDate() + index) % 3 !== 0);
}

/**
 * Booking a haircut. The salon is closed on Sundays, so `isDateDisabled`
 * turns them off, and `minDate` and `maxDate` allow today and the next six
 * weeks. If the first day is after the last, every day is disabled.
 * Change month with the arrow buttons, Page Up and Page Down, or on a
 * touch screen by swiping the days left or right. Arrow keys move between
 * days. A canceled click leaves the selection alone. Enter and the arrow
 * keys work from the day with focus.
 */
export function Appointment() {
  const timesId = useId();
  const first = today();
  const [date, setDate] = useState<Date | null>(
    first.getDay() === 0 ? addDays(first, 1) : first,
  );
  const [time, setTime] = useState<string | null>(null);
  const times = date ? freeTimes(date) : [];

  return (
    <Card
      className={styles.appointment}
      title="Book a haircut"
      description="Klipp & Krøll, Torggata 12. Women's cut, 45 minutes."
    >
      <div className={styles.columns}>
        <div className={styles.dates}>
          <Calendar
            aria-label="Day"
            value={date}
            onChange={(day) => {
              setDate(day);
              setTime(null);
            }}
            minDate={first}
            maxDate={addDays(first, 42)}
            isDateDisabled={(day) => day.getDay() === 0}
          />
        </div>
        <Stack spacing="m">
          {date ? (
            <>
              <h3 id={timesId} className={styles.heading}>
                Free times {longDate(date)}
              </h3>
              <RadioGroup
                variant="chips"
                name="time"
                aria-labelledby={timesId}
                value={time ?? ''}
                onChange={(e) => setTime(e.currentTarget.value)}
              >
                {times.map((slot) => (
                  <Radio key={slot} value={slot}>
                    {slot}
                  </Radio>
                ))}
              </RadioGroup>
            </>
          ) : (
            <p className={styles.muted}>Pick a day to see free times.</p>
          )}
          <Button disabled={!date || !time} className={styles.book}>
            {date && time ? `Book ${time}` : 'Book'}
          </Button>
        </Stack>
      </div>
    </Card>
  );
}

const PRICE_PER_NIGHT = 1550;

function nights(range: DateRange | null) {
  if (!range?.start || !range.end) {
    return 0;
  }
  return Math.round(
    (Date.UTC(
      range.end.getFullYear(),
      range.end.getMonth(),
      range.end.getDate(),
    ) -
      Date.UTC(
        range.start.getFullYear(),
        range.start.getMonth(),
        range.start.getDate(),
      )) /
      86_400_000,
  );
}

/**
 * A stay at a cabin with `DateRangeCalendar`. The first click sets the
 * arrival. Then click the same day or a later day to set the departure, or
 * an earlier day to move the arrival. When the range has an end, the next
 * click starts a new range. `caption` puts a short note under the days.
 */
export function CabinStay() {
  const [range, setRange] = useState<DateRange | null>(() => {
    const start = addDays(new Date(), 14);
    return { start, end: addDays(start, 3) };
  });
  const count = nights(range);

  return (
    <Card
      className={styles.cabin}
      title="Hyttetun, Hemsedal"
      description={
        <>
          Cabin for 6 with sauna,{' '}
          <Money value={PRICE_PER_NIGHT} fractionDigits={0} /> a night.
        </>
      }
    >
      <Stack spacing="m" marginTop="m">
        <div className={styles.dates}>
          <DateRangeCalendar
            aria-label="Arrival and departure"
            value={range}
            onChange={setRange}
            minDate={today()}
            caption={
              range?.start && !range.end
                ? 'Now pick the day you leave.'
                : 'Check-in from 15:00, check-out by 12:00.'
            }
          />
        </div>
        <div className={styles.summary} aria-live="polite">
          {count > 0 ? (
            <>
              <span>
                {count} {count === 1 ? 'night' : 'nights'}
              </span>
              <Money
                value={count * PRICE_PER_NIGHT}
                fractionDigits={0}
                className={styles.total}
              />
            </>
          ) : (
            <span className={styles.muted}>Pick arrival and departure.</span>
          )}
        </div>
        <Button disabled={count === 0} className={styles.book}>
          Book cabin
        </Button>
      </Stack>
    </Card>
  );
}
