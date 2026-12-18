import styles from './SegmentedControl.stories.module.scss';

import { useState } from 'react';
import { IoGridOutline, IoListOutline, IoMapOutline } from 'react-icons/io5';

import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { SearchInput } from './SearchInput';
import { Segment, SegmentedControl } from './SegmentedControl';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

const PERIODS = [
  { value: 'day', label: 'Day', count: 4 },
  { value: 'week', label: 'Week', count: 18 },
  { value: 'month', label: 'Month', count: 73 },
  { value: 'year', label: 'Year', count: 912 },
];

export function Playground() {
  const [period, setPeriod] = useState('week');
  const [size, setSize] = useState<'s' | 'm'>('m');
  const [fullWidth, setFullWidth] = useState(false);
  const [counts, setCounts] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [yearDisabled, setYearDisabled] = useState(false);

  const options = PERIODS.map(({ count, ...option }) => ({
    ...option,
    count: counts ? count : undefined,
    disabled: option.value === 'year' && yearDisabled,
  }));

  const code = jsx('SegmentedControl', [
    'aria-label="Period"',
    'value={period}',
    'onChange={setPeriod}',
    size === 's' && 'size="s"',
    fullWidth && 'fullWidth',
    disabled && 'disabled',
    `options={[\n${options
      .map(
        (option) =>
          `    { value: '${option.value}', label: '${option.label}'${
            option.count == null ? '' : `, count: ${option.count}`
          }${option.disabled ? ', disabled: true' : ''} },`,
      )
      .join('\n')}\n  ]}`,
  ]);

  return (
    <>
      <Intro>
        SegmentedControl picks one of two to five options that change what the
        screen shows, like a period or a filter. It is compact and fits a phone.
        It works like radio buttons: Tab goes to the chosen segment, and the
        arrow keys choose another. Give it a name with <code>aria-label</code>.
        A count goes in a small badge after the label.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Size">
              <Toggles
                name="segmented-size"
                value={size}
                onChange={setSize}
                options={[
                  ['s', 'Small'],
                  ['m', 'Medium'],
                ]}
              />
            </Control>
            <Switch
              checked={fullWidth}
              onChange={(e) => setFullWidth(e.currentTarget.checked)}
            >
              Full width
            </Switch>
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
              checked={yearDisabled}
              onChange={(e) => setYearDisabled(e.currentTarget.checked)}
            >
              Year disabled
            </Switch>
          </>
        }
      >
        <SegmentedControl
          aria-label="Period"
          value={period}
          onChange={setPeriod}
          size={size}
          fullWidth={fullWidth}
          disabled={disabled}
          options={options}
        />
      </PlaygroundLayout>
    </>
  );
}

type Status = 'all' | 'open' | 'done';

const TASKS = [
  { id: 1, title: 'Order new shelves', done: false },
  { id: 2, title: 'Call the landlord', done: true },
  { id: 3, title: 'Paint the back room', done: false },
  { id: 4, title: 'Send the invoice to Berg AS', done: true },
  { id: 5, title: 'Fix the door bell', done: false },
  { id: 6, title: 'Book the van for Friday', done: true },
  { id: 7, title: 'Pay the electricity bill', done: true },
];

/**
 * A filter bar over a list, as on a phone. The control fills the width on
 * phones (`fullWidth={[true, false, false]}`), and the counts follow the
 * search. The value is typed: `onChange` gives a `Status`.
 */
export function FilterBar() {
  const [status, setStatus] = useState<Status>('open');
  const [query, setQuery] = useState('');

  const found = TASKS.filter((task) =>
    task.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const shown = found.filter(
    (task) => status === 'all' || task.done === (status === 'done'),
  );

  return (
    <Card className={styles.narrow} title="Tasks">
      <Stack spacing="m" marginTop="m">
        <div className={styles.filterBar}>
          <SearchInput
            aria-label="Search tasks"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <SegmentedControl<Status>
            aria-label="Show"
            fullWidth={[true, false, false]}
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: found.length },
              {
                value: 'open',
                label: 'Open',
                count: found.filter((task) => !task.done).length,
              },
              {
                value: 'done',
                label: 'Done',
                count: found.filter((task) => task.done).length,
              },
            ]}
          />
        </div>
        {shown.length > 0 ? (
          <ListGroup>
            {shown.map((task) => (
              <ListGroupItem
                key={task.id}
                title={task.title}
                end={<Badge>{task.done ? 'Done' : 'Open'}</Badge>}
              />
            ))}
          </ListGroup>
        ) : (
          <p className={styles.muted}>No tasks here.</p>
        )}
      </Stack>
    </Card>
  );
}

/**
 * Write the options as `<Segment>` children for icons or your own props on
 * the radio. An icon alone needs an `aria-label`. Without `value`, the
 * control keeps its own value from `defaultValue`, and sends it with a
 * form under its `name`. A form reset goes back to `defaultValue`.
 */
export function InAForm() {
  const [sent, setSent] = useState('');

  return (
    <form
      className={styles.narrow}
      onSubmit={(e) => {
        e.preventDefault();
        setSent(String(new FormData(e.currentTarget).get('view')));
      }}
    >
      <Stack spacing="m">
        <SegmentedControl aria-label="View" name="view" defaultValue="list">
          <Segment value="list" aria-label="List">
            <IoListOutline aria-hidden />
          </Segment>
          <Segment value="grid" aria-label="Grid">
            <IoGridOutline aria-hidden />
          </Segment>
          <Segment value="map" aria-label="Map">
            <IoMapOutline aria-hidden />
          </Segment>
        </SegmentedControl>
        <Stack horizontal spacing="s">
          <Button type="submit">Save</Button>
          <Button type="reset" variant="outlined">
            Reset
          </Button>
        </Stack>
        {sent && <p className={styles.muted}>Sent: view={sent}</p>}
      </Stack>
    </form>
  );
}
