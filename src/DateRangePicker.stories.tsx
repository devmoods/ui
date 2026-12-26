import styles from './DatePicker.stories.module.scss';

import { useState } from 'react';

import { Button } from './Button';
import { type DateRange } from './Calendar';
import { DateRangePicker } from './DateRangePicker';
import { Stack } from './Layout';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const showRange = (value: DateRange | null) =>
  value === null
    ? 'null'
    : `{ start: ${value.start?.toDateString() ?? 'null'}, end: ${
        value.end?.toDateString() ?? 'null'
      } }`;

export function Playground() {
  const [value, setValue] = useState<DateRange | null>(null);
  const [limits, setLimits] = useState<'none' | 'past' | 'future'>('past');
  const [clearable, setClearable] = useState(true);
  const [hint, setHint] = useState(true);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const today = addDays(new Date(), 0);

  const code = jsx('DateRangePicker', [
    'label="Period"',
    hint && 'hint="Type two dates, or pick them in the calendar."',
    'value={range}',
    'onChange={setRange}',
    limits === 'past' && 'maxDate={today}',
    limits === 'future' && 'minDate={today}',
    clearable && 'clearable',
    error && 'error="Pick a period."',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        DateRangePicker is a field for a period: a start and an end day. Type
        both dates, or open the calendar and pick the first day and then the
        last. The value changes only when both days are picked. Close the
        calendar after the first day, and the field keeps the period it had.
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
                  ['past', 'Until today'],
                  ['future', 'From today'],
                ]}
              />
            </Control>
            <Switch
              checked={clearable}
              onChange={(e) => setClearable(e.currentTarget.checked)}
            >
              Clearable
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
          <DateRangePicker
            label="Period"
            hint={
              hint ? 'Type two dates, or pick them in the calendar.' : undefined
            }
            value={value}
            onChange={setValue}
            maxDate={limits === 'past' ? today : undefined}
            minDate={limits === 'future' ? today : undefined}
            clearable={clearable}
            error={error ? 'Pick a period.' : undefined}
            disabled={disabled}
          />
          <span className={styles.muted}>
            Value: <code>{showRange(value)}</code>
          </span>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

const presets = [
  { label: 'Last 7 days', days: 7 },
  { label: 'Last 30 days', days: 30 },
  { label: 'Last 90 days', days: 90 },
];

/**
 * The period of a sales report. The buttons set common periods, and the
 * field takes any other. The report has no future, so `maxDate` is today.
 */
export function ReportPeriod() {
  const today = addDays(new Date(), 0);
  const [range, setRange] = useState<DateRange | null>({
    start: addDays(today, -6),
    end: today,
  });
  const days =
    range?.start && range.end
      ? Math.round(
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
        ) + 1
      : 0;

  return (
    <Stack spacing="m" className={styles.stay}>
      <Stack horizontal spacing="s" wrap>
        {presets.map((preset) => (
          <Button
            key={preset.days}
            variant="outlined"
            onClick={() =>
              setRange({ start: addDays(today, 1 - preset.days), end: today })
            }
          >
            {preset.label}
          </Button>
        ))}
      </Stack>
      <DateRangePicker
        label="Period"
        value={range}
        onChange={setRange}
        maxDate={today}
        clearable
      />
      <div className={styles.summary} aria-live="polite">
        {days > 0 ? (
          <span>
            Sales for {days} {days === 1 ? 'day' : 'days'}
          </span>
        ) : (
          <span className={styles.muted}>Pick a period to see sales.</span>
        )}
      </div>
    </Stack>
  );
}

/**
 * Without `value`, the field keeps its own range, starting at
 * `defaultValue`. A form reset goes back to it. With `startName` and
 * `endName`, the form gets the two dates in the same format in every locale.
 * With `value`, a new range from the app replaces typed dates even when
 * the app cancels a reset. If the handler moves focus and disables the
 * surrounding fieldset, the field shows the saved range.
 */
export function InAForm() {
  const [sent, setSent] = useState<string | null>(null);
  const today = addDays(new Date(), 0);

  return (
    <form
      className={styles.field}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSent(`${data.get('from')} and ${data.get('to')}`);
      }}
      onReset={() => setSent(null)}
    >
      <Stack spacing="m">
        <DateRangePicker
          label="Holiday"
          startName="from"
          endName="to"
          defaultValue={{ start: addDays(today, 14), end: addDays(today, 21) }}
          minDate={today}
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
