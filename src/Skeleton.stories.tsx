import { useEffect, useState } from 'react';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Grid } from './Grid';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Panel } from './Panel';
import { Skeleton, SkeletonText } from './Skeleton';
import { Slider } from './Slider';
import { Stat } from './Stat';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

/** Pretends to fetch for `ms`, and starts again on `reload`. */
function useFakeLoad(ms: number) {
  const [round, setRound] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(timer);
  }, [ms, round]);

  return [loading, () => setRound((current) => current + 1)] as const;
}

type Kind = 'text' | 'rect' | 'circle' | 'lines';

export function Playground() {
  const [kind, setKind] = useState<Kind>('lines');
  const [lines, setLines] = useState(3);
  const [animate, setAnimate] = useState(true);

  const code =
    kind === 'lines'
      ? jsx('SkeletonText', [
          lines !== 3 && `lines={${lines}}`,
          !animate && 'animate={false}',
        ])
      : jsx('Skeleton', [
          kind !== 'text' && `variant="${kind}"`,
          kind === 'text' && 'width={200}',
          !animate && 'animate={false}',
        ]);

  return (
    <>
      <Intro>
        A Skeleton is a gray shape that stands in for content while it loads.
        Give it the size of the real content, so the page does not jump when the
        data comes. <code>variant</code> is <code>text</code> (one line),{' '}
        <code>rect</code> (an image or a chart) or <code>circle</code> (an
        avatar). <code>SkeletonText</code> is a paragraph of lines. Skeletons
        are hidden from screen readers.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Shape">
              <Toggles
                name="kind"
                value={kind}
                onChange={setKind}
                options={[
                  ['lines', 'Lines'],
                  ['text', 'Text'],
                  ['rect', 'Rect'],
                  ['circle', 'Circle'],
                ]}
              />
            </Control>
            {kind === 'lines' && (
              <Control label={`Lines: ${lines}`}>
                <Slider
                  aria-label="Lines"
                  min={1}
                  max={6}
                  value={lines}
                  onChange={(e) => setLines(Number(e.currentTarget.value))}
                />
              </Control>
            )}
            <Switch
              checked={animate}
              onChange={(e) => setAnimate(e.currentTarget.checked)}
            >
              Animate
            </Switch>
          </>
        }
      >
        {kind === 'lines' ? (
          <SkeletonText lines={lines} animate={animate} />
        ) : (
          <Skeleton
            variant={kind}
            width={kind === 'text' ? 200 : undefined}
            animate={animate}
          />
        )}
      </PlaygroundLayout>
    </>
  );
}

const MESSAGES = [
  {
    name: 'Ingrid Haugen',
    text: 'Is the oak table still for sale? I can pick it up on Saturday.',
  },
  { name: 'Ola Nordmann', text: 'Thanks, the chairs came today. All good!' },
  { name: 'Sofie Berg', text: 'Can you send it to Bergen? I pay for it.' },
];

/**
 * An inbox that loads. Each skeleton row has the same shape as a real row:
 * a circle for the avatar and two lines of text, so nothing moves when the
 * messages come.
 */
export function Inbox() {
  const [loading, reload] = useFakeLoad(1500);

  return (
    <Panel style={{ maxWidth: 480 }}>
      <Stack
        horizontal
        justifyContent="space-between"
        alignItems="center"
        marginBottom="s"
      >
        <h2 className="dmk-text-headline">Messages</h2>
        <Button variant="outlined" disabled={loading} onClick={reload}>
          Load again
        </Button>
      </Stack>
      <ListGroup flush aria-busy={loading}>
        {MESSAGES.map((message, index) =>
          loading ? (
            <ListGroupItem
              key={message.name}
              start={<Skeleton variant="circle" />}
              // A margin makes each bar as tall as the line of text it
              // stands in for, so the row does not change height.
              title={
                <Skeleton width={120 + index * 20} style={{ marginBlock: 4 }} />
              }
              description={
                <Skeleton width="80%" height={12} style={{ marginBlock: 4 }} />
              }
            />
          ) : (
            <ListGroupItem
              key={message.name}
              start={<Avatar name={message.name} />}
              title={message.name}
              description={
                <span className="dmk-line-clamp-1">{message.text}</span>
              }
            />
          ),
        )}
      </ListGroup>
    </Panel>
  );
}

const STATS = [
  { label: 'Sales today', value: '8 450 kr' },
  { label: 'Orders', value: '12' },
  { label: 'New customers', value: '3' },
];

/**
 * Numbers on a dashboard. `width` and `height` make the skeleton as big as
 * the number it stands in for, and the text under it uses `SkeletonText`.
 */
export function Dashboard() {
  const [loading, reload] = useFakeLoad(1500);

  return (
    <Stack spacing="m" style={{ maxWidth: 720 }}>
      <Grid minItemWidth={200}>
        {STATS.map((stat) => (
          <Panel key={stat.label}>
            <Stat
              label={stat.label}
              value={loading ? <Skeleton width={96} height={34} /> : stat.value}
            />
          </Panel>
        ))}
      </Grid>
      <Panel>
        <h2 className="dmk-text-headline dmk-margin-bottom-s">
          Note from Kari
        </h2>
        {loading ? (
          <SkeletonText lines={2} />
        ) : (
          <p>
            The new wool blankets are on the shelf. Put them by the door, they
            sold out last winter.
          </p>
        )}
      </Panel>
      <div>
        <Button variant="outlined" disabled={loading} onClick={reload}>
          Load again
        </Button>
      </div>
    </Stack>
  );
}
