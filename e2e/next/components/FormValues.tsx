'use client';

import {
  Button,
  Checkbox,
  Counter,
  createTheme,
  DatePicker,
  DateRangePicker,
  NumberInput,
  Rating,
  Stack,
  Switch,
  ThemePicker,
  TimePicker,
} from '@devmoods/ui';
import { type ChangeEvent, type MouseEvent, useState } from 'react';

// A search form with no state in the app. The browser puts the fields in the
// URL. Checked in tests/form-values.spec.ts.
export function FormValues() {
  return (
    <Stack as="form" spacing="m">
      <DatePicker
        label="Day"
        name="day"
        // Made here and not in the Server Component, so it is the same day on
        // the server and in the browser, in any time zone.
        defaultValue={new Date(2026, 9, 20)}
        required
      />
      <TimePicker label="Time" name="time" defaultValue="14:30" />
      <DateRangePicker label="Period" startName="from" endName="to" />
      <NumberInput label="Price" name="price" defaultValue={1.5} />
      <Counter label="Weight" name="weight" defaultValue={2.5} step={0.5} />
      <Button type="submit">Search</Button>
      <Button type="reset">Reset</Button>
    </Stack>
  );
}

function ControlledOption({ label }: { label: 'Email' | 'Sync' }) {
  const Option = label === 'Email' ? Checkbox : Switch;
  const [checked, setChecked] = useState(false);
  const [changes, setChanges] = useState(0);

  function change(event: ChangeEvent<HTMLInputElement>) {
    event.preventDefault();
    setChecked(event.target.checked);
    setChanges((count) => count + 1);
  }

  return (
    <Stack as="form" aria-label={`Controlled ${label}`}>
      <Option name="enabled" value="yes" checked={checked} onChange={change}>
        {label}
      </Option>
      <output aria-label="Changes">{changes}</output>
    </Stack>
  );
}

const themes = [1, 2, 3].map((number) => ({
  value: String(number),
  label: `Theme ${number}`,
  theme: createTheme({}),
}));

// A canceled click can also change the controlled value to a third choice.
function ControlledChoice({ rating }: { rating: boolean }) {
  const [value, setValue] = useState('2');
  const [changes, setChanges] = useState(0);
  const [stop, setStop] = useState(false);
  const change = (next: string) => {
    setChanges((count) => count + 1);
    setValue(next);
  };
  const props = {
    name: 'choice',
    onClickCapture(event: MouseEvent) {
      if ((event.target as Element).tagName === 'INPUT' && value === '2') {
        event.preventDefault();
        if (stop) {
          event.stopPropagation();
        }
        setValue('3');
      }
    },
  };

  return (
    <form aria-label={rating ? 'Rating' : 'Theme'}>
      {rating ? (
        <Rating
          {...props}
          value={Number(value)}
          onChange={(e) => change(String(e.target.value))}
        />
      ) : (
        <ThemePicker
          {...props}
          label="Theme"
          options={themes}
          value={value}
          onChange={change}
        />
      )}
      <label>
        <input
          type="checkbox"
          checked={stop}
          onChange={(event) => setStop(event.target.checked)}
        />
        Stop propagation
      </label>
      <output aria-label="Changes">{changes}</output>
    </form>
  );
}

// The browser rolls back a canceled label click after the input handler.
export function OptionForm() {
  const [cancel, setCancel] = useState(false);
  const [changes, setChanges] = useState(0);
  const handlers = {
    onClick(event: MouseEvent<HTMLInputElement>) {
      if (cancel) {
        event.preventDefault();
      }
    },
    onChange: () => setChanges((count) => count + 1),
  };

  return (
    <>
      <Stack as="form" aria-label="Options">
        <Checkbox name="email" {...handlers}>
          Email
        </Checkbox>
        <Switch name="sync" {...handlers}>
          Sync
        </Switch>
        <Button type="button" onClick={() => setCancel(!cancel)}>
          {cancel ? 'Allow changes' : 'Cancel changes'}
        </Button>
        <output aria-label="Changes">{changes}</output>
      </Stack>
      <ControlledOption label="Email" />
      <ControlledOption label="Sync" />
      <ControlledChoice rating />
      <ControlledChoice rating={false} />
    </>
  );
}
