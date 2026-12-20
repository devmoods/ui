import styles from './SegmentedControl.stories.module.scss';

import { useMemo, useState } from 'react';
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
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';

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

type Work = 'all' | 'blocked' | 'working' | 'loops';

/**
 * The look comes from the theme: `segmentedControl` in `createTheme` sets
 * the track, the chosen segment and the count. The first control has the
 * look of the page theme. Below it, the track has round
 * corners instead of a pill, segments that are not chosen have muted text,
 * and the count is a plain number. `intent="warning"` on a segment colors
 * its count, and fills it with the warning color when it is chosen. The
 * label must say it too, like "Needs you".
 */
export function ThemedLook() {
  const [work, setWork] = useState<Work>('blocked');
  const themes = useMemo(() => {
    const fonts = {
      base: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    };
    const look = {
      shadow: 'none',
      radius: '15px',
      height: { s: '44px' },
      fontSize: { s: '13px' },
      letterSpacing: '-0.01em',
      paddingInline: '7px',
      flex: 'auto',
      count: {
        background: 'transparent',
        fontSize: '12px',
        fontWeight: 500,
        padding: '0',
        minWidth: '0',
      },
    };
    return [
      createTheme({
        fonts,
        colors: { surface: '#ffffff', warning: '#ffb61e' },
        segmentedControl: {
          ...look,
          background: '#e7eaef',
          text: '#555e70',
          checked: {
            background: '#ffffff',
            shadow: '0 1px 3px #16192b1f, 0 1px 1px #16192b0f',
            fontWeight: 600,
          },
        },
      }),
      createTheme({
        fonts,
        colors: {
          surface: '#1b1e24',
          primaryText: '#f5f6f9',
          warning: '#ffb61e',
        },
        segmentedControl: {
          ...look,
          background: '#20232b',
          text: '#b1b7c3',
          checked: {
            background: '#3b404a',
            shadow: '0 1px 3px #0000004d, inset 0 0.5px 0 #ffffff18',
            fontWeight: 600,
          },
        },
      }),
    ];
  }, []);

  const control = (name: string) => (
    <SegmentedControl<Work>
      aria-label={name}
      size="s"
      fullWidth
      value={work}
      onChange={setWork}
      options={[
        { value: 'all', label: 'All' },
        { value: 'blocked', label: 'Needs you', count: 2, intent: 'warning' },
        { value: 'working', label: 'Working', count: 5 },
        { value: 'loops', label: 'Loops', count: 3 },
      ]}
    />
  );

  return (
    <Stack spacing="m" className={styles.narrow}>
      {control('Show work')}
      <ThemeScope theme={themes[0]} className={styles.themed}>
        {control('Show work, light')}
      </ThemeScope>
      <ThemeScope theme={themes[1]} className={styles.themed}>
        {control('Show work, dark')}
      </ThemeScope>
    </Stack>
  );
}

type Build = 'all' | 'failing' | 'warnings' | 'passing';

/**
 * `intent` marks a segment that needs attention, or one that is fine. The
 * count gets the color of the intent, and the chosen segment is filled
 * with it. Here failing builds are `danger`, builds with warnings are
 * `warning`, and passing builds are `success`.
 */
export function Intents() {
  const [build, setBuild] = useState<Build>('failing');

  return (
    <SegmentedControl<Build>
      aria-label="Builds"
      value={build}
      onChange={setBuild}
      options={[
        { value: 'all', label: 'All', count: 19 },
        { value: 'failing', label: 'Failing', count: 2, intent: 'danger' },
        { value: 'warnings', label: 'Warnings', count: 5, intent: 'warning' },
        { value: 'passing', label: 'Passing', count: 12, intent: 'success' },
      ]}
    />
  );
}

/**
 * Two controls right on top of each other, like the filters of a map. On
 * touch screens each segment takes taps 44px tall, and each control keeps
 * room for that inside its own box. So a tap never picks in the other
 * control, also when the theme makes the controls small.
 */
export function Stacked() {
  const [layer, setLayer] = useState('map');
  const [place, setPlace] = useState('cafes');

  return (
    <div className={styles.stacked}>
      <SegmentedControl
        aria-label="Layer"
        fullWidth
        value={layer}
        onChange={setLayer}
        options={[
          { value: 'map', label: 'Map' },
          { value: 'satellite', label: 'Satellite' },
        ]}
      />
      <SegmentedControl
        aria-label="Places"
        size="s"
        fullWidth
        value={place}
        onChange={setPlace}
        options={[
          { value: 'shops', label: 'Shops' },
          { value: 'cafes', label: 'Cafés' },
          { value: 'parks', label: 'Parks' },
        ]}
      />
    </div>
  );
}
