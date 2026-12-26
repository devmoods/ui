import styles from './TimePicker.stories.module.scss';

import { type SubmitEventHandler, useId, useState } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { Counter, useCounterState } from './Counter';
import { DatePicker } from './DatePicker';
import { Label } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { TimePicker } from './TimePicker';

export const category = 'forms';

type Step = '15' | '60' | '900' | '1800';

export function Playground() {
  const [value, setValue] = useState<string | null>('09:30');
  const [format, setFormat] = useState<'24' | '12'>('24');
  const [step, setStep] = useState<Step>('900');
  const [showSeconds, setShowSeconds] = useState(false);
  const [limits, setLimits] = useState(false);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const code = jsx('TimePicker', [
    'label="Meeting time"',
    'size={240}',
    hint && 'hint="Meetings last 30 minutes."',
    'value={time}',
    'onChange={setTime}',
    step !== '60' && `step={${step}}`,
    limits && 'min="09:00"',
    limits && 'max="17:00"',
    showSeconds && 'showSeconds',
    // Always set: without it the locale picks 12 or 24 hours.
    format === '12' ? 'use12Hour' : 'use12Hour={false}',
    error && 'error="Pick a time within office hours."',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        TimePicker is a field for a time of day. Type the time, or open the list
        with the clock button or Arrow Down and pick hours and minutes. The
        value is always a 24-hour string like <code>&quot;14:30&quot;</code>,
        also when the field shows 12 hours. The list stays open by the field
        while you scroll the page. Escape or a click outside closes it, and a
        time you picked but did not save with OK is dropped. Tab moves on to the
        next field, closes the list and saves a time you typed. A new time from
        the app replaces an unfinished edit even when the app cancels a form
        reset. If the handler moves focus and disables the surrounding fieldset,
        the field shows the saved time.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Format">
              <Toggles
                name="format"
                value={format}
                onChange={setFormat}
                options={[
                  ['24', '24 hours'],
                  ['12', '12 hours'],
                ]}
              />
            </Control>
            <Control label="Step">
              <Toggles
                name="step"
                value={step}
                onChange={setStep}
                options={[
                  ['15', '15 s'],
                  ['60', '1 min'],
                  ['900', '15 min'],
                  ['1800', '30 min'],
                ]}
              />
            </Control>
            <Switch
              checked={showSeconds}
              onChange={(e) => setShowSeconds(e.currentTarget.checked)}
            >
              Seconds
            </Switch>
            <Switch
              checked={limits}
              onChange={(e) => setLimits(e.currentTarget.checked)}
            >
              Office hours only (09–17)
            </Switch>
            <Switch
              checked={hint}
              onChange={(e) => setHint(e.currentTarget.checked)}
            >
              Hint
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <Stack spacing="s" className={styles.field}>
          <TimePicker
            label="Meeting time"
            size={240}
            hint={hint ? 'Meetings last 30 minutes.' : undefined}
            value={value}
            onChange={setValue}
            step={Number(step)}
            min={limits ? '09:00' : undefined}
            max={limits ? '17:00' : undefined}
            showSeconds={showSeconds}
            use12Hour={format === '12'}
            error={error ? 'Pick a time within office hours.' : undefined}
            disabled={disabled}
            placeholder="Pick a time"
          />
          <span className={styles.muted}>
            Value: <code>{value === null ? 'null' : `"${value}"`}</code>
          </span>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

function tomorrow() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
}

/**
 * A table booking at a restaurant. Dinner is served from 16:00, and the last
 * table is at 21:30, so `min` and `max` limit the list, and `step={900}`
 * gives quarter hours. Send the form without a date or time to see the
 * errors.
 */
export function TableBooking() {
  const guestsId = useId();
  const [date, setDate] = useState<Date | null>(tomorrow);
  const [time, setTime] = useState<string | null>(null);
  const guests = useCounterState(2);
  const [submitted, setSubmitted] = useState(false);
  const [booked, setBooked] = useState(false);

  const dateError =
    submitted && !date ? 'Pick a date for your table.' : undefined;
  const timeError =
    submitted && !time ? 'Pick a time for your table.' : undefined;

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setBooked(!!time && !!date);
  };

  if (booked && date && time) {
    return (
      <Alert
        intent="success"
        title="Your table is booked"
        className={styles.form}
      >
        Table for {guests.value} on{' '}
        {date.toLocaleDateString('en-GB', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}{' '}
        at {time}. We sent the details to your email.{' '}
        <Button variant="text" onClick={() => setBooked(false)}>
          Change booking
        </Button>
      </Alert>
    );
  }

  return (
    <Card
      as="form"
      noValidate
      onSubmit={onSubmit}
      className={styles.form}
      title="Book a table"
      description="Trattoria Bryggen, Bergen"
    >
      <Stack spacing="m" marginTop="m">
        <div className={styles.pair}>
          <DatePicker
            label="Date"
            value={date}
            onChange={setDate}
            minDate={tomorrow()}
            error={dateError}
          />
          <TimePicker
            label="Time"
            value={time}
            onChange={setTime}
            min="16:00"
            max="21:30"
            step={900}
            placeholder="hh:mm"
            error={timeError}
          />
        </div>
        <div>
          <Label htmlFor={guestsId}>Guests</Label>
          <Counter id={guestsId} name="guests" {...guests} min={1} max={8} />
        </div>
        <Input
          label="Name"
          name="name"
          autoComplete="name"
          defaultValue="Ingrid Hansen"
        />
        <Button type="submit" className={styles.submit}>
          Book table
        </Button>
      </Stack>
    </Card>
  );
}

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

interface Hours {
  open: boolean;
  from: string | null;
  to: string | null;
}

/**
 * Opening hours in the settings of a shop. A closed day disables its fields
 * with `disabled`. The closing time must come after the opening time, or the
 * field shows an `error`. In a table like this, each field gets its name
 * from `aria-label`, and the column headers are only for the eye.
 */
export function OpeningHours() {
  const [week, setWeek] = useState<Hours[]>(() =>
    DAYS.map((_, index) => ({
      open: index < 6,
      from: '10:00',
      to: index < 5 ? '20:00' : index === 5 ? '18:00' : null,
    })),
  );

  const update = (index: number, change: Partial<Hours>) =>
    setWeek((current) =>
      current.map((day, i) => (i === index ? { ...day, ...change } : day)),
    );

  return (
    <Card
      className={styles.hours}
      title="Opening hours"
      description="Sykkelverkstedet, Grünerløkka. Shown on your page and in maps."
    >
      <div className={styles.week}>
        <div className={styles.head} aria-hidden>
          <span>Day</span>
          <span>Opens</span>
          <span>Closes</span>
        </div>
        {week.map((day, index) => {
          const name = DAYS[index];
          const closesTooEarly =
            day.open && !!day.from && !!day.to && day.to <= day.from;
          return (
            <div key={name} className={styles.day}>
              <Switch
                checked={day.open}
                onChange={(e) =>
                  update(index, { open: e.currentTarget.checked })
                }
              >
                {name}
              </Switch>
              <TimePicker
                aria-label={`${name} opens`}
                value={day.open ? day.from : null}
                onChange={(from) => update(index, { from })}
                step={1800}
                disabled={!day.open}
                placeholder={day.open ? 'hh:mm' : 'Closed'}
              />
              <TimePicker
                aria-label={`${name} closes`}
                value={day.open ? day.to : null}
                onChange={(to) => update(index, { to })}
                step={1800}
                disabled={!day.open}
                placeholder={day.open ? 'hh:mm' : 'Closed'}
                error={closesTooEarly ? 'Must be after opening.' : undefined}
              />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const LOCALES = [
  ['en-US', 'English (US)'],
  ['ko-KR', 'Korean'],
  ['zh-TW', 'Chinese (Taiwan)'],
  ['es-MX', 'Spanish (Mexico)'],
  ['ar-EG', 'Arabic (Egypt)'],
  ['nb-NO', 'Norwegian'],
] as const;

/**
 * With a locale that uses 12 hours, the field and the period list use the
 * locale's names for AM and PM, before or after the time. Typed text is read
 * with those names, and with `AM` and `PM`. All the fields here share one
 * value, so change one and see the others follow.
 */
export function InOtherLanguages() {
  const [value, setValue] = useState<string | null>('14:30');

  return (
    <Stack spacing="m">
      <div className={styles.locales}>
        {LOCALES.map(([locale, language]) => (
          <TimePicker
            key={locale}
            label={language}
            hint={locale}
            locale={locale}
            value={value}
            onChange={setValue}
          />
        ))}
      </div>
      <span className={styles.muted}>
        Value: <code>{value === null ? 'null' : `"${value}"`}</code>
      </span>
    </Stack>
  );
}
