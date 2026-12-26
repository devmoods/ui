import styles from './DatePicker.stories.module.scss';

import { useRef, useState } from 'react';

import { Button } from './Button';
import { DatePicker } from './DatePicker';
import { Stack } from './Layout';
import { LocaleProvider, useLocale } from './LocaleProvider';
import { Money } from './Money';
import { Picker } from './Picker';
import { Select } from './Select';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { locales } from './storybook/store';
import { CodeBlock } from './storybook/StorySource';
import { Switch } from './Switch';
import { TimePicker } from './TimePicker';

export const category = 'forms';

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const isWeekend = (date: Date) => date.getDay() === 0 || date.getDay() === 6;

const showDate = (value: Date | null) =>
  value === null
    ? 'null'
    : Number.isNaN(value.getTime())
      ? 'Invalid Date'
      : value.toDateString();

export function Playground() {
  const [value, setValue] = useState<Date | null>(null);
  const [limits, setLimits] = useState<'none' | 'twoWeeks' | 'tomorrow'>(
    'twoWeeks',
  );
  const [noWeekends, setNoWeekends] = useState(true);
  const [hint, setHint] = useState(true);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const today = addDays(new Date(), 0);
  const minDate =
    limits === 'twoWeeks'
      ? today
      : limits === 'tomorrow'
        ? addDays(today, 1)
        : undefined;
  const maxDate = limits === 'twoWeeks' ? addDays(today, 14) : undefined;

  const code = jsx('DatePicker', [
    'label="Delivery date"',
    hint && 'hint="We deliver Monday to Friday."',
    'value={date}',
    'onChange={setDate}',
    limits === 'twoWeeks' && 'minDate={today}',
    limits === 'twoWeeks' && 'maxDate={addDays(today, 14)}',
    limits === 'tomorrow' && 'minDate={addDays(today, 1)}',
    noWeekends && 'isDateDisabled={isWeekend}',
    error && 'error="Pick a day we deliver."',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        DatePicker is a field for a date. Type it, or open the calendar with the
        button or Arrow Down. Days outside <code>minDate</code> and{' '}
        <code>maxDate</code>, and days where <code>isDateDisabled</code> is
        true, can not be picked. When today can not be picked, the calendar
        opens on the first day that can.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Days to pick from">
              <Toggles
                name="limits"
                wrap
                value={limits}
                onChange={setLimits}
                options={[
                  ['none', 'All'],
                  ['twoWeeks', '2 weeks'],
                  ['tomorrow', 'From tomorrow'],
                ]}
              />
            </Control>
            <Switch
              checked={noWeekends}
              onChange={(e) => setNoWeekends(e.currentTarget.checked)}
            >
              No weekends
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
          <DatePicker
            label="Delivery date"
            hint={hint ? 'We deliver Monday to Friday.' : undefined}
            value={value}
            onChange={setValue}
            minDate={minDate}
            maxDate={maxDate}
            isDateDisabled={noWeekends ? isWeekend : undefined}
            error={error ? 'Pick a day we deliver.' : undefined}
            disabled={disabled}
          />
          <span className={styles.muted}>
            Value: <code>{showDate(value)}</code>
          </span>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Check-in and check-out at a hotel. Check-in is tomorrow at the earliest,
 * and check-out must be after check-in, so each field gets a `minDate`.
 * When check-in moves past check-out, check-out is cleared. Click a field
 * and press Arrow Down to pick with the keyboard.
 */
export function HotelStay() {
  const tomorrow = addDays(new Date(), 1);
  const [checkIn, setCheckIn] = useState<Date | null>(null);
  const [checkOut, setCheckOut] = useState<Date | null>(null);
  const nights =
    checkIn && checkOut
      ? Math.round(
          (Date.UTC(
            checkOut.getFullYear(),
            checkOut.getMonth(),
            checkOut.getDate(),
          ) -
            Date.UTC(
              checkIn.getFullYear(),
              checkIn.getMonth(),
              checkIn.getDate(),
            )) /
            86_400_000,
        )
      : 0;

  return (
    <Stack spacing="m" className={styles.stay}>
      <div className={styles.pair}>
        <DatePicker
          label="Check-in"
          value={checkIn}
          onChange={(date) => {
            setCheckIn(date);
            if (date && checkOut && checkOut <= date) {
              setCheckOut(null);
            }
          }}
          minDate={tomorrow}
        />
        <DatePicker
          label="Check-out"
          value={checkOut}
          onChange={setCheckOut}
          minDate={checkIn ? addDays(checkIn, 1) : addDays(tomorrow, 1)}
        />
      </div>
      <div className={styles.summary} aria-live="polite">
        {nights > 0 ? (
          <>
            <span>
              {nights} {nights === 1 ? 'night' : 'nights'}, double room
            </span>
            <Money value={nights * 1290} fractionDigits={0} />
          </>
        ) : (
          <span className={styles.muted}>
            Pick your dates to see the price.
          </span>
        )}
      </div>
    </Stack>
  );
}

/**
 * An API can send text that is not a date, like an old profile with a
 * broken birthday. `new Date(text)` is then an Invalid Date. The picker
 * shows an empty field, and picking a day replaces the bad value.
 */
export function InvalidValue() {
  const [value, setValue] = useState<Date | null>(new Date('31.02.1987'));

  return (
    <Stack spacing="s" className={styles.field}>
      <DatePicker
        label="Date of birth"
        hint="The old system had “31.02.1987”."
        value={value}
        onChange={setValue}
        maxDate={new Date()}
      />
      <span className={styles.muted}>
        Value: <code>{showDate(value)}</code>
      </span>
    </Stack>
  );
}

/**
 * Put `LocaleProvider` at the root of the app and give it the user's
 * language. The date format, month names, first day of the week, 12 or 24
 * hours and money all follow it. Type a date in any separator, or as
 * `2026-10-20`.
 */
export function Locales() {
  // Starts at the locale picked in the header.
  const headerLocale = useLocale();
  const [locale, setLocale] = useState(headerLocale ?? 'nb-NO');
  const [date, setDate] = useState<Date | null>(new Date());
  const [time, setTime] = useState<string | null>('14:30');

  return (
    <Stack spacing="m" className={styles.field}>
      <Select
        label="Locale"
        value={locale}
        onChange={(event) => setLocale(event.target.value)}
      >
        {locales.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </Select>
      <LocaleProvider locale={locale}>
        <DatePicker label="Date" value={date} onChange={setDate} />
        <TimePicker label="Time" value={time} onChange={setTime} />
        <div>
          Price: <Money value={1234.5} currency="EUR" />
        </div>
      </LocaleProvider>
      <CodeBlock
        code={`<LocaleProvider locale="${locale}">\n  <App />\n</LocaleProvider>`}
      />
    </Stack>
  );
}

const clinics = [
  { value: 'sentrum', label: 'Sentrum', description: 'Storgata 1' },
  { value: 'majorstuen', label: 'Majorstuen', description: 'Bogstadveien 52' },
  {
    value: 'grunerlokka',
    label: 'Grünerløkka',
    description: 'Thorvald Meyers gate 30',
  },
];

/**
 * A plain form with no state for the fields. Without `value`, they keep
 * their own, starting at `defaultValue`, and a form reset goes back to it.
 * With `value`, a new date from the app takes precedence over an unfinished
 * edit even if the app cancels the reset. If the handler moves focus and
 * disables the surrounding fieldset, the field shows the saved date.
 * With `name`, the form gets the same text in every locale, and not the text
 * the user sees.
 */
export function InAForm() {
  const [sent, setSent] = useState<string | null>(null);

  return (
    <form
      className={styles.field}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSent(`${data.get('date')} and ${data.get('time')}`);
      }}
      onReset={() => setSent(null)}
    >
      <Stack spacing="m">
        <DatePicker
          label="Pick-up date"
          name="date"
          defaultValue={addDays(new Date(), 1)}
          required
        />
        <TimePicker
          label="Pick-up time"
          name="time"
          defaultValue="14:30"
          step={900}
          required
        />
        <Stack horizontal spacing="s">
          <Button type="submit">Send</Button>
          <Button type="reset" variant="outlined">
            Reset
          </Button>
        </Stack>
        <span className={styles.muted} aria-live="polite">
          Sent: <code>{sent ?? 'nothing yet'}</code>
        </span>
      </Stack>
    </form>
  );
}

/**
 * Move an appointment in a native `<dialog>`, opened with `showModal()`.
 * The list of clinics, the calendar and the time picker go into the
 * dialog, so they are drawn above it, and the dialog's edge does not cut
 * them off. Escape closes the open picker first, and the dialog on the
 * next press.
 */
export function RescheduleInADialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [appointment, setAppointment] = useState(() => {
    // A week from now, moved past a weekend.
    let date = addDays(new Date(), 7);

    while (isWeekend(date)) {
      date = addDays(date, 1);
    }
    return { clinic: 'sentrum', date, time: '10:30' };
  });
  const [clinic, setClinic] = useState<string | null>(appointment.clinic);
  const [date, setDate] = useState<Date | null>(appointment.date);
  const [time, setTime] = useState<string | null>(appointment.time);
  const clinicName = (value: string) =>
    clinics.find((option) => option.value === value)?.label;

  return (
    <Stack spacing="s" alignItems="flex-start">
      <span>
        Dentist in {clinicName(appointment.clinic)}:{' '}
        {appointment.date.toDateString()} at {appointment.time}
      </span>
      <Button
        onClick={() => {
          setClinic(appointment.clinic);
          setDate(appointment.date);
          setTime(appointment.time);
          dialogRef.current?.showModal();
        }}
      >
        Move appointment
      </Button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="reschedule-title"
      >
        <form
          method="dialog"
          onSubmit={() => {
            if (clinic && date && time) {
              setAppointment({ clinic, date, time });
            }
          }}
        >
          <Stack spacing="m">
            <h2 id="reschedule-title" className={styles.dialogTitle}>
              Move appointment
            </h2>
            <Picker
              label="Clinic"
              options={clinics}
              value={clinic}
              onChange={setClinic}
            />
            <DatePicker
              label="Date"
              value={date}
              onChange={setDate}
              minDate={addDays(new Date(), 1)}
              isDateDisabled={isWeekend}
            />
            <TimePicker
              label="Time"
              value={time}
              onChange={setTime}
              min="08:00"
              max="16:00"
              step={900}
            />
            <Stack horizontal spacing="s" justifyContent="flex-end">
              <Button
                type="button"
                variant="outlined"
                onClick={() => dialogRef.current?.close()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!clinic || !date || !time}>
                Save
              </Button>
            </Stack>
          </Stack>
        </form>
      </dialog>
    </Stack>
  );
}
