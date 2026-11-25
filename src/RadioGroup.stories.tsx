import { useId, useState } from 'react';

import { Badge } from './Badge';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Radio, RadioGroup } from './RadioGroup';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

export const API = () => {
  const name = useId();
  const [value, setValue] = useState<string>('first');
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
};

export function Basic() {
  const name = useId();
  const [value, setValue] = useState<string>();
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled={false}
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function Disabled() {
  const name = useId();
  const [value, setValue] = useState<string>('first');
  return (
    <RadioGroup
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function Inline() {
  const name = useId();
  const [value, setValue] = useState<string>();
  return (
    <RadioGroup
      as={Stack}
      name={name}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      disabled={false}
      horizontal
    >
      <Radio value="first">First</Radio>
      <Radio value="second">Second</Radio>
      <Radio value="third">Third</Radio>
    </RadioGroup>
  );
}

export function ToggleGroup() {
  const name = useId();
  const [value, setValue] = useState<string>();
  return (
    <div style={{ width: 140 }}>
      <RadioGroup
        as={Stack}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={false}
        horizontal
        variant="toggleGroup"
      >
        <Radio value="kmh">km/h</Radio>
        <Radio value="mph">mph</Radio>
      </RadioGroup>
    </div>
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
