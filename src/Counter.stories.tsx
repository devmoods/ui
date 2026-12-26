import styles from './Counter.stories.module.scss';

import { type SubmitEventHandler, useId, useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { Counter, useCounterState } from './Counter';
import { Label } from './Form';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export function Playground() {
  const id = useId();
  const state = useCounterState(2);
  const [step, setStep] = useState<'1' | '0.5'>('1');
  const [limits, setLimits] = useState(true);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [compact, setCompact] = useState(false);

  const code = `<Label htmlFor={id}>Weight (kg)</Label>
${jsx('Counter', [
  'id={id}',
  '{...useCounterState(2)}',
  limits && 'min={0}',
  limits && 'max={5}',
  step !== '1' && `step={${step}}`,
  error && 'error',
  disabled && 'disabled',
  compact && 'compact',
])}`;

  return (
    <>
      <Intro>
        Counter is a number field with a minus and a plus button. Use it for
        small numbers the user changes a few steps at a time, like tickets or
        guests. A fractional <code>step</code> also works with Arrow Up and
        Down. Fractional limits also allow decimals in the form. The user can
        type a number directly. The buttons are disabled at <code>min</code> and{' '}
        <code>max</code>. Leaving the field or pressing Enter applies those
        limits. Update <code>value</code> right away in <code>onChange</code> so
        the next keystroke uses the new number. A delayed update keeps the edit
        if it matches a pending change. If the field locks during an edit, the
        text stays until the next blur or Enter after it unlocks. Moving focus
        during a form reset discards the edit unless the reset is canceled. A
        new value from the app takes precedence. Give it a name with{' '}
        <code>Label</code> and <code>htmlFor</code>. It is as tall as the other
        fields. <code>compact</code> keeps it small in a list, with 44px for
        taps on touch screens.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Step">
              <Toggles
                name="step"
                value={step}
                onChange={setStep}
                options={[
                  ['1', '1'],
                  ['0.5', '0.5'],
                ]}
              />
            </Control>
            <Switch
              checked={limits}
              onChange={(e) => setLimits(e.currentTarget.checked)}
            >
              Limits (0 to 5)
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
            <Switch
              checked={compact}
              onChange={(e) => setCompact(e.currentTarget.checked)}
            >
              Compact
            </Switch>
          </>
        }
      >
        <Label htmlFor={id}>Weight (kg)</Label>
        <Counter
          id={id}
          {...state}
          min={limits ? 0 : undefined}
          max={limits ? 5 : undefined}
          step={Number(step)}
          error={error}
          disabled={disabled}
          compact={compact}
        />
      </PlaygroundLayout>
    </>
  );
}

const TICKETS = [
  { id: 'adult', name: 'Adult', description: '16 years and up', price: 395 },
  { id: 'child', name: 'Child', description: '3 to 15 years', price: 245 },
  { id: 'senior', name: 'Senior', description: '67 years and up', price: 295 },
];

/**
 * Buying tickets. Each Counter is controlled with `useCounterState`, so the
 * total can be shown at once. `min={0}` and `max={10}` keep the numbers
 * sensible, and the label in the row title names each field. `compact`
 * makes them fit in the rows.
 */
export function TicketOrder() {
  const id = useId();
  const adult = useCounterState(2);
  const child = useCounterState(1);
  const senior = useCounterState(0);
  const counts = { adult, child, senior };
  const total = TICKETS.reduce(
    (sum, ticket) =>
      sum +
      Number(counts[ticket.id as keyof typeof counts].value || 0) *
        ticket.price,
    0,
  );

  return (
    <Card
      className={styles.order}
      title="Akvariet i Bergen"
      description="Saturday 12 December, open 10:00 to 18:00."
    >
      <ListGroup flush>
        {TICKETS.map((ticket) => (
          <ListGroupItem
            key={ticket.id}
            title={<label htmlFor={`${id}-${ticket.id}`}>{ticket.name}</label>}
            description={
              <>
                <Money value={ticket.price} fractionDigits={0} />
                <div>{ticket.description}</div>
              </>
            }
            end={
              <Counter
                id={`${id}-${ticket.id}`}
                {...counts[ticket.id as keyof typeof counts]}
                min={0}
                max={10}
                compact
              />
            }
          />
        ))}
      </ListGroup>
      <div className={styles.total} aria-live="polite">
        <span>Total</span>
        <Money value={total} fractionDigits={0} />
      </div>
      <Button disabled={total === 0} className={styles.pay}>
        Go to payment
      </Button>
    </Card>
  );
}

/**
 * Guests for a family room, with room for two children. Without `value`,
 * the Counter keeps the number itself and starts at `defaultValue`. The
 * number is sent with the form under its `name`. The plus button is
 * disabled at `max`.
 */
export function RoomGuests() {
  const adultsId = useId();
  const childrenId = useId();
  const [result, setResult] = useState<string | null>(null);

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setResult(
      `Searching for ${data.get('adults')} adults and ${data.get('children')} children.`,
    );
  };

  return (
    <Stack as="form" onSubmit={onSubmit} spacing="m" className={styles.room}>
      <div className={styles.guests}>
        <div>
          <Label htmlFor={adultsId}>Adults</Label>
          <Counter
            id={adultsId}
            name="adults"
            defaultValue={2}
            min={1}
            max={4}
          />
        </div>
        <div>
          <Label htmlFor={childrenId}>Children</Label>
          <Counter
            id={childrenId}
            name="children"
            defaultValue={2}
            min={0}
            max={2}
          />
        </div>
      </div>
      <Stack horizontal spacing="m" alignItems="center">
        <Button type="submit">Search rooms</Button>
        <span className={styles.muted} role="status">
          {result}
        </span>
      </Stack>
    </Stack>
  );
}
