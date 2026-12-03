import { useState } from 'react';

import { DatePicker } from './DatePicker';
import { Stack } from './Layout';
import { LocaleProvider, useLocale } from './LocaleProvider';
import { Money } from './Money';
import { Select } from './Select';
import { locales } from './storybook/store';
import { CodeBlock } from './storybook/StorySource';
import { TimePicker } from './TimePicker';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = useState<Date | null>(new Date());

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker label="Date" value={value} onChange={setValue} />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}

// An API can send text that is not a date. `new Date(text)` is then an
// Invalid Date. The picker shows an empty field, and picking a day replaces
// the bad value.
export function InvalidValue() {
  const [value, setValue] = useState<Date | null>(new Date('not a date'));

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker label="Date from the API" value={value} onChange={setValue} />
      <div>
        Selected:{' '}
        {value === null
          ? 'None'
          : Number.isNaN(value.getTime())
            ? 'Invalid Date'
            : value.toDateString()}
      </div>
    </Stack>
  );
}

export function WithLimits() {
  const today = new Date();
  const [value, setValue] = useState<Date | null>(today);

  const min = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 7,
  );
  const max = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 7,
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker
        label="Within two weeks"
        value={value}
        onChange={setValue}
        minDate={min}
        maxDate={max}
      />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
    </Stack>
  );
}

/**
 * A booking that starts tomorrow at the earliest. Today can not be picked,
 * so the calendar opens with focus on the first day that can. Click the
 * field and press Arrow Down to try it with the keyboard.
 */
export function FromTomorrow() {
  const [value, setValue] = useState<Date | null>(null);
  const today = new Date();
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1,
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
      <DatePicker
        label="Check-in"
        value={value}
        onChange={setValue}
        minDate={tomorrow}
      />
      <div>Selected: {value ? value.toDateString() : 'None'}</div>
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
    <Stack spacing="m" style={{ maxWidth: 260, paddingBottom: 320 }}>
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
        <Money value={1234.5} currency="EUR" />
      </LocaleProvider>
      <CodeBlock
        code={`<LocaleProvider locale="${locale}">\n  <App />\n</LocaleProvider>`}
      />
    </Stack>
  );
}
