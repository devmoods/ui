import { useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { CircularProgress } from './CircularProgress';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { Slider } from './Slider';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';

type Size = '24' | '40' | '64' | '120';
type Thickness = '2' | '4' | '8';

export function Playground() {
  const [mode, setMode] = useState<'loading' | 'value'>('value');
  const [value, setValue] = useState(65);
  const [size, setSize] = useState<Size>('64');
  const [thickness, setThickness] = useState<Thickness>('4');
  const showValue = mode === 'value';

  const code = jsx(
    'CircularProgress',
    [
      showValue && `value={${value}}`,
      `size={${size}}`,
      thickness !== '2' && `thickness={${thickness}}`,
      showValue ? 'aria-label="Weekly goal"' : 'aria-label="Loading"',
    ],
    showValue && Number(size) >= 64
      ? `<strong style={{ color: 'var(--colors-primary-text)' }}>\n  ${value}%\n</strong>`
      : undefined,
  );

  return (
    <>
      <Intro>
        A CircularProgress is a ring. Without <code>value</code> it spins, to
        show that something is loading. With a <code>value</code> from 0 to 100
        it shows how much is done, like a goal for the week. Put a short text in
        the middle when the ring is big enough.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Mode">
              <Toggles
                name="mode"
                value={mode}
                onChange={setMode}
                options={[
                  ['value', 'Value'],
                  ['loading', 'Loading'],
                ]}
              />
            </Control>
            {showValue && (
              <Control label={`Value: ${value}`}>
                <Slider
                  aria-label="Value"
                  min={0}
                  max={100}
                  value={value}
                  onChange={(e) => setValue(Number(e.currentTarget.value))}
                />
              </Control>
            )}
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['24', '24'],
                  ['40', '40'],
                  ['64', '64'],
                  ['120', '120'],
                ]}
              />
            </Control>
            <Control label="Thickness">
              <Toggles
                name="thickness"
                value={thickness}
                onChange={setThickness}
                options={[
                  ['2', '2'],
                  ['4', '4'],
                  ['8', '8'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Stack horizontal justifyContent="center">
          <CircularProgress
            value={showValue ? value : undefined}
            size={Number(size)}
            thickness={Number(thickness)}
            aria-label={showValue ? 'Weekly goal' : 'Loading'}
          >
            {showValue && Number(size) >= 64 && (
              <strong style={{ color: 'var(--colors-primary-text)' }}>
                {value}%
              </strong>
            )}
          </CircularProgress>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A goal ring in a running app: 23.4 of 30 km this week. The number in
 * the middle says the same as the ring, so nobody has to guess. Text in
 * the ring takes the ring color, so set the text color yourself.
 */
export function WeeklyGoal() {
  const distance = 23.4;
  const goal = 30;
  const percent = Math.round((distance / goal) * 100);

  return (
    <Panel style={{ maxWidth: 420 }} padding="l">
      <Stack horizontal={[false, true, true]} spacing="l" alignItems="center">
        <CircularProgress
          value={percent}
          size={112}
          thickness={10}
          aria-label="Weekly running goal"
          aria-valuetext={`${distance} of ${goal} km`}
        >
          <Stack
            spacing="none"
            alignItems="center"
            style={{ color: 'var(--colors-primary-text)' }}
          >
            <strong className="dmk-text-title3">{distance}</strong>
            <span className="dmk-text-caption1 dmk-text-muted">
              of {goal} km
            </span>
          </Stack>
        </CircularProgress>
        <Stack spacing="xs">
          <h2 className="dmk-text-headline">This week</h2>
          <span className="dmk-text-muted">
            {(goal - distance).toFixed(1)} km to go. A long run on Sunday gets
            you there.
          </span>
        </Stack>
      </Stack>
    </Panel>
  );
}

const RINGS = [
  { label: 'Steps', value: 82, text: '8 200 of 10 000' },
  { label: 'Active minutes', value: 100, text: '45 of 45 min' },
  { label: 'Sleep', value: 64, text: '5 h 8 min of 8 h' },
];

/**
 * Small rings in a row of cards. `color` takes any CSS color, so use a theme
 * variable, like `var(--colors-success)` for a goal that is reached.
 */
export function DailyRings() {
  return (
    <Grid minItemWidth={160}>
      {RINGS.map((ring) => (
        <Card key={ring.label}>
          <Stack horizontal spacing="s" alignItems="center">
            <CircularProgress
              value={ring.value}
              size={48}
              thickness={5}
              color={ring.value >= 100 ? 'var(--colors-success)' : undefined}
              aria-label={ring.label}
              aria-valuetext={ring.text}
            />
            <Stack spacing="none">
              <strong>{ring.label}</strong>
              <span className="dmk-text-footnote dmk-text-muted">
                {ring.text}
              </span>
            </Stack>
          </Stack>
        </Card>
      ))}
    </Grid>
  );
}

/**
 * Storage used in a settings page. The ring turns red when the disk is
 * almost full.
 */
export function Storage() {
  const items = [
    { label: 'Photos', size: 3.1 },
    { label: 'Receipts', size: 0.8 },
    { label: 'Backups', size: 0.7 },
  ];
  const used = items.reduce((sum, item) => sum + item.size, 0);
  const total = 5;
  const percent = Math.round((used / total) * 100);

  return (
    <Panel style={{ maxWidth: 420 }}>
      <Stack horizontal spacing="m" alignItems="center" marginBottom="s">
        <CircularProgress
          value={percent}
          size={64}
          thickness={6}
          color={percent > 85 ? 'var(--colors-danger)' : undefined}
          aria-label="Storage used"
          aria-valuetext={`${used.toFixed(1)} of ${total} GB`}
        >
          <span
            className="dmk-text-footnote dmk-text-semibold"
            style={{ color: 'var(--colors-primary-text)' }}
          >
            {percent}%
          </span>
        </CircularProgress>
        <Stack spacing="none">
          <h2 className="dmk-text-headline">Storage</h2>
          <span className="dmk-text-muted">
            {used.toFixed(1)} of {total} GB used
          </span>
        </Stack>
      </Stack>
      <ListGroup flush>
        {items.map((item) => (
          <ListGroupItem
            key={item.label}
            title={item.label}
            end={<span className="dmk-text-muted">{item.size} GB</span>}
          />
        ))}
      </ListGroup>
    </Panel>
  );
}

/**
 * While data loads, show a spinner with a label. Give it a size that fits
 * the space it holds, so the page does not jump.
 */
export function Loading() {
  const [loading, setLoading] = useState(true);

  return (
    <Panel style={{ maxWidth: 420 }}>
      <Stack spacing="m">
        <Stack horizontal justifyContent="space-between" alignItems="center">
          <h2 className="dmk-text-headline">Orders</h2>
          <Button variant="outlined" onClick={() => setLoading(!loading)}>
            {loading ? 'Show orders' : 'Load again'}
          </Button>
        </Stack>
        {loading ? (
          <Stack
            alignItems="center"
            justifyContent="center"
            style={{ minHeight: 120 }}
          >
            <CircularProgress size={40} aria-label="Loading orders" />
          </Stack>
        ) : (
          <ListGroup flush style={{ minHeight: 120 }}>
            <ListGroupItem title="#1043 Magnus Lie" end="649 kr" />
            <ListGroupItem title="#1042 Sofie Berg" end="1 290 kr" />
          </ListGroup>
        )}
      </Stack>
    </Panel>
  );
}
