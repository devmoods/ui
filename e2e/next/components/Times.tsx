'use client';

import {
  Button,
  Stack,
  DatePicker,
  DateRangePicker,
  Picker,
  TimePicker,
} from '@devmoods/ui';
import { useState } from 'react';

// Locales that write 12 hours in different ways (#165).
// tests/times.spec.ts checks the text.
const locales = ['en-US', 'ko-KR', 'zh-TW', 'es-MX', 'ar-EG'];

// Shows each time the app gets, and can put another element in the field.
function SavedTime() {
  const [time, setTime] = useState<string | null>('23:58');
  const [saved, setSaved] = useState<(string | null)[]>([]);
  const [multiline, setMultiline] = useState(false);

  return (
    <>
      <TimePicker
        label="Saved"
        size={240}
        use12Hour={false}
        multiline={multiline}
        value={time}
        onChange={(next) => {
          setTime(next);
          setSaved((times) => [...times, next]);
        }}
      />
      <output aria-label="Saved times">{saved.join(', ')}</output>
      <Button onClick={() => setMultiline((on) => !on)}>
        Change the element
      </Button>
    </>
  );
}

export function Times() {
  return (
    <Stack padding="m" spacing="l">
      <div data-sized="">
        <TimePicker
          label="Seconds"
          size={180}
          showSeconds
          use12Hour
          value="14:30:00"
        />
        <DatePicker label="Date" size={180} />
        <DateRangePicker label="Range" size={180} />
      </div>
      <TimePicker label="Closed" min="10:05" max="10:10" step={900} />
      <Picker
        aria-label="Zone"
        sheet
        searchable
        options={[{ value: 'utc', label: 'UTC' }]}
      />
      {locales.map((locale) => (
        <TimePicker key={locale} label={locale} locale={locale} value="14:30" />
      ))}
      <SavedTime />
    </Stack>
  );
}
