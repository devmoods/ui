import { useState } from 'react';

import { Input } from './Input';
import { Stack } from './Layout';
import { TimePicker } from './TimePicker';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = useState<string | null>('09:30');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker label="Meeting time" value={value} onChange={setValue} />
      {/* Tab from the time goes on to this field and closes the picker. */}
      <Input label="Note" />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function WithStep() {
  const [value, setValue] = useState<string | null>('09:30');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Meeting time (15-min intervals)"
        value={value}
        onChange={setValue}
        step={900}
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function WithConstraints() {
  const [value, setValue] = useState<string | null>(null);

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Office hours"
        value={value}
        onChange={setValue}
        min="09:00"
        max="17:00"
        step={900}
        placeholder="Select a time"
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function TwelveHourFormat() {
  const [value, setValue] = useState<string | null>('14:30');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Appointment time"
        value={value}
        onChange={setValue}
        use12Hour
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

/**
 * With a locale that uses 12 hours, the field and the period list use the
 * locale's names for AM and PM, before or after the time. Typed text is read
 * with those names, and with `AM` and `PM`.
 */
export function InOtherLanguages() {
  const [value, setValue] = useState<string | null>('14:30');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      {['en-US', 'ko-KR', 'zh-TW', 'es-MX', 'ar-EG', 'nb-NO'].map((locale) => (
        <TimePicker
          key={locale}
          label={locale}
          locale={locale}
          value={value}
          onChange={setValue}
        />
      ))}
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function WithSeconds() {
  const [value, setValue] = useState<string | null>('09:30:45');

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Precise time"
        value={value}
        onChange={setValue}
        showSeconds
        step={15}
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function TwelveHourWithSeconds() {
  const [value, setValue] = useState<string | null>('14:30:00');

  return (
    <Stack spacing="m" style={{ maxWidth: 300 }}>
      <TimePicker
        label="Event start time"
        value={value}
        onChange={setValue}
        use12Hour
        showSeconds
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}

export function Disabled() {
  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker label="Disabled time picker" value="10:00" disabled />
    </Stack>
  );
}

export function WithError() {
  const [value, setValue] = useState<string | null>(null);

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Required time"
        value={value}
        onChange={setValue}
        error={!value ? 'Please select a time' : undefined}
        placeholder="Select a time"
      />
    </Stack>
  );
}

export function WithHint() {
  const [value, setValue] = useState<string | null>(null);

  return (
    <Stack spacing="m" style={{ maxWidth: 260 }}>
      <TimePicker
        label="Delivery time"
        hint="Choose a time slot for delivery"
        value={value}
        onChange={setValue}
        step={1800}
        placeholder="Select a time"
      />
      <div>Selected time: {value ?? 'None'}</div>
    </Stack>
  );
}
