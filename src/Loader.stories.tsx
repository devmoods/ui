import { useEffect, useState } from 'react';
import { HiCheckCircle } from 'react-icons/hi2';

import { Button } from './Button';
import { CircularProgress } from './CircularProgress';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Loader } from './Loader';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';

const ORDERS = [
  { id: '#1043', name: 'Magnus Lie', total: '649 kr' },
  { id: '#1042', name: 'Sofie Berg', total: '1 290 kr' },
  { id: '#1041', name: 'Jonas Dahl', total: '349 kr' },
];

type Speed = '200' | '3000';

export function Playground() {
  const [speed, setSpeed] = useState<Speed>('3000');
  const [delay, setDelay] = useState<'0' | '500'>('500');
  const [round, setRound] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), Number(speed));
    return () => clearTimeout(timer);
  }, [speed, round]);

  const code = jsx(
    'Loader',
    [delay !== '0' && `delay={${delay}}`],
    '<CircularProgress size={40} />',
  );

  return (
    <>
      <Intro>
        A Loader shows its child, like a <code>CircularProgress</code>, while
        something loads. It is read out as &quot;Loading&quot; by screen
        readers. Most loads are fast, so give it a <code>delay</code> of about
        500 ms. Then the user only sees a spinner when the wait is long.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Server">
              <Toggles
                name="speed"
                value={speed}
                onChange={setSpeed}
                options={[
                  ['200', 'Fast'],
                  ['3000', 'Slow'],
                ]}
              />
            </Control>
            <Control label="Delay">
              <Toggles
                name="delay"
                value={delay}
                onChange={setDelay}
                options={[
                  ['0', 'None'],
                  ['500', '500 ms'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Panel>
          <Stack
            horizontal
            justifyContent="space-between"
            alignItems="center"
            marginBottom="s"
          >
            <h2 className="dmk-text-headline">Orders</h2>
            <Button
              variant="outlined"
              disabled={loading}
              onClick={() => setRound(round + 1)}
            >
              Load again
            </Button>
          </Stack>
          {loading ? (
            <Loader delay={Number(delay)} style={{ minHeight: 152 }}>
              <CircularProgress size={40} />
            </Loader>
          ) : (
            <ListGroup flush style={{ minHeight: 152 }}>
              {ORDERS.map((order) => (
                <ListGroupItem
                  key={order.id}
                  title={`${order.id} ${order.name}`}
                  end={order.total}
                />
              ))}
            </ListGroup>
          )}
        </Panel>
      </PlaygroundLayout>
    </>
  );
}

/**
 * `inline` keeps the loader in the line of text, here next to a short status
 * under a field. Type an address and leave the field to check it.
 */
export function AddressCheck() {
  const [status, setStatus] = useState<'idle' | 'checking' | 'found'>(
    'checking',
  );

  useEffect(() => {
    if (status !== 'checking') {
      return;
    }
    const timer = setTimeout(() => setStatus('found'), 2500);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <Panel style={{ maxWidth: 480 }}>
      <Stack spacing="s">
        <Input
          label="Delivery address"
          defaultValue="Storgata 12, 0155 Oslo"
          onChange={() => setStatus('idle')}
          onBlur={() => setStatus('checking')}
        />
        {/* A div, not a p: Loader and CircularProgress render divs. */}
        <div
          role="status"
          className="dmk-text-footnote dmk-text-muted"
          style={{ minHeight: '1.5em' }}
        >
          {status === 'checking' && (
            <Stack horizontal spacing="xs" alignItems="center">
              Checking the address
              <Loader delay={300} inline>
                <CircularProgress size={16} thickness={3} />
              </Loader>
            </Stack>
          )}
          {status === 'found' && (
            <Stack horizontal spacing="xs" alignItems="center">
              <HiCheckCircle
                aria-hidden
                style={{ color: 'var(--colors-success)' }}
              />
              We deliver to this address
            </Stack>
          )}
        </div>
      </Stack>
    </Panel>
  );
}
