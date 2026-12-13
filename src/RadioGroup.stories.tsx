import styles from './RadioGroup.stories.module.scss';

import { useId, useState } from 'react';

import { Badge } from './Badge';
import { Card } from './Card';
import { FieldSet, Legend } from './Form';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import {
  InlineRadioGroupLayout,
  Radio,
  RadioGroup,
  StandardRadioGroupLayout,
} from './RadioGroup';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const DELIVERY = [
  { value: 'pickup', label: 'Pick up in store', price: 0 },
  { value: 'home', label: 'Home delivery', price: 99 },
  { value: 'express', label: 'Express, before 12:00', price: 199 },
];

export function Playground() {
  const [delivery, setDelivery] = useState('home');
  const [inline, setInline] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const legendId = useId();

  const code = jsx(
    'RadioGroup',
    [
      'name="delivery"',
      'aria-labelledby={legendId}',
      'value={delivery}',
      'onChange={(e) => setDelivery(e.target.value)}',
      inline && 'as={Stack}',
      inline && 'horizontal',
      inline && 'wrap',
      disabled && 'disabled',
      error && 'error',
    ],
    '<Radio value="pickup">Pick up in store</Radio>\n<Radio value="home">Home delivery</Radio>\n<Radio value="express" disabled>Express, before 12:00</Radio>',
  );

  return (
    <>
      <Intro>
        RadioGroup lets the user pick exactly one option, and shows all of them
        at once. Use it for two to five choices. For more, use a Select or a
        Picker. Start with a sensible choice when there is one. The group sets{' '}
        <code>name</code> and <code>checked</code> on each Radio.{' '}
        <code>disabled</code> and <code>error</code> go to all options, but an
        option's own <code>disabled</code> wins: Express is not available here.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={inline}
              onChange={(e) => setInline(e.currentTarget.checked)}
            >
              On one line
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
          </>
        }
      >
        <FieldSet error={error}>
          <Legend id={legendId}>Delivery</Legend>
          <RadioGroup
            name="delivery"
            aria-labelledby={legendId}
            value={delivery}
            onChange={(e) => setDelivery(e.target.value)}
            disabled={disabled}
            error={error}
            // The same as `as={Stack} horizontal wrap` on one line.
            as={inline ? InlineRadioGroupLayout : StandardRadioGroupLayout}
            wrap={inline}
          >
            {DELIVERY.map((option) => (
              <Radio
                key={option.value}
                value={option.value}
                disabled={option.value === 'express'}
              >
                {option.label}{' '}
                <span className={styles.muted}>
                  {option.price === 0 ? (
                    'Free'
                  ) : (
                    <Money value={option.price} fractionDigits={0} />
                  )}
                </span>
              </Radio>
            ))}
          </RadioGroup>
        </FieldSet>
      </PlaygroundLayout>
    </>
  );
}

const RUN = { distance: 10.4, minutes: 52, climb: 135 };

/**
 * `variant="toggleGroup"` shows the options as joined buttons, like a
 * segmented control. It fits a small choice that changes the view at once,
 * like units. Set `as={Stack} horizontal` to put them on one line.
 */
export function ToggleGroup() {
  const [units, setUnits] = useState('metric');
  const metric = units === 'metric';
  const distance = metric ? RUN.distance : RUN.distance * 0.621371;
  const speed = distance / (RUN.minutes / 60);
  const climb = metric ? RUN.climb : RUN.climb * 3.28084;

  return (
    <Card
      className={styles.narrow}
      title="Morning run"
      description="Saturday 14 November, 07:12"
    >
      <Stack spacing="m" marginTop="m">
        <RadioGroup
          as={Stack}
          horizontal
          variant="toggleGroup"
          name="units"
          aria-label="Units"
          value={units}
          onChange={(e) => setUnits(e.target.value)}
        >
          <Radio value="metric">km</Radio>
          <Radio value="imperial">miles</Radio>
        </RadioGroup>
        <ListGroup>
          <ListGroupItem
            title="Distance"
            end={`${distance.toFixed(1)} ${metric ? 'km' : 'mi'}`}
          />
          <ListGroupItem
            title="Average speed"
            end={`${speed.toFixed(1)} ${metric ? 'km/h' : 'mph'}`}
          />
          <ListGroupItem
            title="Climb"
            end={`${Math.round(climb)} ${metric ? 'm' : 'ft'}`}
          />
        </ListGroup>
      </Stack>
    </Card>
  );
}

const ORDERS = [
  { id: 1041, customer: 'Ingrid Dahl', status: 'New' },
  { id: 1040, customer: 'Jonas Berg', status: 'New' },
  { id: 1039, customer: 'Sara Lie', status: 'Packed' },
  { id: 1038, customer: 'Emil Haugen', status: 'Sent' },
  { id: 1037, customer: 'Nora Vik', status: 'Sent' },
  { id: 1036, customer: 'Oskar Moen', status: 'Sent' },
  { id: 1035, customer: 'Thea Solberg', status: 'Returned' },
];

const STATUSES = ['New', 'Packed', 'Sent', 'Returned'];

export function Chips() {
  const name = useId();
  const [value, setValue] = useState('');
  const [counts, setCounts] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);

  const orders = ORDERS.filter((order) => !value || order.status === value);
  const count = (status: string) =>
    ORDERS.filter((order) => !status || order.status === status).length;

  const code = jsx(
    'RadioGroup',
    [
      'variant="chips"',
      'name="status"',
      'aria-label="Status"',
      'value={value}',
      'onChange={(e) => setValue(e.target.value)}',
      disabled && 'disabled',
      error && 'error',
    ],
    ['', ...STATUSES]
      .map(
        (status) =>
          `<Radio value="${status}">${status || 'All'}${counts ? ` (${count(status)})` : ''}</Radio>`,
      )
      .join('\n'),
  );

  return (
    <>
      <Intro>
        Chips filter a list by one choice. They wrap over several lines, so they
        fit on a phone. A radio can not be turned off by pressing it again, so
        add an "All" chip to clear the filter. A count goes in the label.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={counts}
              onChange={(e) => setCounts(e.currentTarget.checked)}
            >
              Counts
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
          </>
        }
      >
        <Stack>
          <RadioGroup
            variant="chips"
            name={name}
            aria-label="Status"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={disabled}
            error={error}
          >
            {['', ...STATUSES].map((status) => (
              <Radio key={status} value={status}>
                {status || 'All'}
                {counts && ` (${count(status)})`}
              </Radio>
            ))}
          </RadioGroup>
          <ListGroup>
            {orders.map((order) => (
              <ListGroupItem
                key={order.id}
                title={order.customer}
                end={<Badge>{order.status}</Badge>}
              />
            ))}
          </ListGroup>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}
