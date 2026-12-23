import styles from './DateTimePicker.stories.module.scss';

import { type SubmitEventHandler, useState } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { DateTimePicker } from './DateTimePicker';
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

export const category = 'forms';

type Step = '60' | '900' | '1800';

export function Playground() {
  const [value, setValue] = useState<Date | null>(null);
  // Kept, so the limit does not move while you try it.
  const [now] = useState(() => new Date());
  const [limits, setLimits] = useState<'none' | 'past' | 'future'>('future');
  const [step, setStep] = useState<Step>('900');
  const [clearable, setClearable] = useState(true);
  const [hint, setHint] = useState(true);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const code = jsx('DateTimePicker', [
    'label="Meeting"',
    hint && 'hint="In your own time zone."',
    'value={date}',
    'onChange={setDate}',
    limits === 'future' && 'min={now}',
    limits === 'past' && 'max={now}',
    step !== '60' && `step={${step}}`,
    clearable && 'clearable',
    error && 'error="You have another meeting then."',
    disabled && 'disabled',
  ]);

  return (
    <>
      <Intro>
        DateTimePicker is a field for a moment: a date and a time, with one
        label, one error and one value. The value is a <code>Date</code> when
        both are filled in, and <code>null</code> until then. The time counts in{' '}
        <code>min</code> and <code>max</code> too. Pick a time early in the day
        and then today, and the time is emptied when it has passed.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Allowed">
              <Toggles
                name="limits"
                wrap
                value={limits}
                onChange={setLimits}
                options={[
                  ['none', 'All'],
                  ['past', 'Until now'],
                  ['future', 'From now'],
                ]}
              />
            </Control>
            <Control label="Step">
              <Toggles
                name="step"
                value={step}
                onChange={setStep}
                options={[
                  ['60', '1 min'],
                  ['900', '15 min'],
                  ['1800', '30 min'],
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
          <DateTimePicker
            label="Meeting"
            hint={hint ? 'In your own time zone.' : undefined}
            value={value}
            onChange={setValue}
            min={limits === 'future' ? now : undefined}
            max={limits === 'past' ? now : undefined}
            step={Number(step)}
            clearable={clearable}
            error={error ? 'You have another meeting then.' : undefined}
            disabled={disabled}
          />
          <span className={styles.muted}>
            Value: <code>{value ? value.toString() : 'null'}</code>
          </span>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Plan a post for later. `min` is now, so a time that has passed can not
 * be picked, and `step={900}` gives quarter hours. Send the form empty to
 * see the error.
 */
export function SchedulePost() {
  const [now] = useState(() => new Date());
  const [text, setText] = useState('We open our new shop in Bergen!');
  const [publishAt, setPublishAt] = useState<Date | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [planned, setPlanned] = useState<Date | null>(null);

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setPlanned(publishAt);
  };

  if (planned) {
    return (
      <Alert
        intent="success"
        title="Your post is planned"
        className={styles.form}
      >
        It goes out on{' '}
        {planned.toLocaleString('en-GB', {
          dateStyle: 'full',
          timeStyle: 'short',
        })}
        .{' '}
        <Button variant="text" onClick={() => setPlanned(null)}>
          Change it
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
      title="New post"
    >
      <Stack spacing="m" marginTop="m">
        <Input
          label="Text"
          multiline
          rows={3}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        <DateTimePicker
          label="Publish"
          value={publishAt}
          onChange={setPublishAt}
          min={now}
          step={900}
          clearable
          error={
            submitted && !publishAt ? 'Pick a date and a time.' : undefined
          }
        />
        <Button type="submit" className={styles.submit}>
          Plan post
        </Button>
      </Stack>
    </Card>
  );
}
