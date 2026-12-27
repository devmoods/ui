import { useState } from 'react';

import { Button } from './Button';
import { Card } from './Card';
import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Loader } from './Loader';
import { LoadError } from './LoadError';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { useQuery } from './useQuery';

export function Playground() {
  const [size, setSize] = useState<'s' | 'm'>('m');
  const [description, setDescription] = useState(true);
  const [canRetry, setCanRetry] = useState(true);
  const [isPending, setIsPending] = useState(false);

  const code = jsx('LoadError', [
    'title="Could not load the orders"',
    description && 'description="Check your connection."',
    canRetry && 'onRetry={orders.refetch}',
    isPending && 'isPending',
    size !== 'm' && 'size="s"',
  ]);

  return (
    <>
      <Intro>
        Show a LoadError in place of a list, a card or a page that did not load.
        Say what failed, and let the user try again without loading the whole
        page.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Size">
              <Toggles
                name="size"
                value={size}
                onChange={setSize}
                options={[
                  ['s', 'Small'],
                  ['m', 'Medium'],
                ]}
              />
            </Control>
            <Switch
              checked={description}
              onChange={(e) => setDescription(e.currentTarget.checked)}
            >
              Description
            </Switch>
            <Switch
              checked={canRetry}
              onChange={(e) => setCanRetry(e.currentTarget.checked)}
            >
              Can try again
            </Switch>
            <Switch
              checked={isPending}
              onChange={(e) => setIsPending(e.currentTarget.checked)}
            >
              Pending
            </Switch>
          </>
        }
      >
        <LoadError
          title="Could not load the orders"
          description={description ? 'Check your connection.' : undefined}
          onRetry={canRetry ? () => {} : undefined}
          isPending={isPending}
          size={size}
        />
      </PlaygroundLayout>
    </>
  );
}

const ORDERS = [
  { id: '#1043', name: 'Magnus Lie', total: '649 kr' },
  { id: '#1042', name: 'Sofie Berg', total: '1 290 kr' },
];

// A pretend server that fails two times, and then works.
function createServer() {
  let tries = 0;

  return async (signal?: AbortSignal) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    signal?.throwIfAborted();

    tries++;
    if (tries <= 2) {
      throw new Error('The server is down');
    }
    return ORDERS;
  };
}

/**
 * With `useQuery`, show it on `lastError`. That stays while the new request
 * runs, so the button keeps its place and focus. Here the first two tries
 * fail.
 */
export function WithUseQuery() {
  const [getOrders] = useState(createServer);
  const orders = useQuery(getOrders, []);

  return (
    <Card title="Latest orders" style={{ maxWidth: 400 }}>
      {orders.lastError ? (
        <LoadError
          size="s"
          titleAs="h4"
          title="Could not load the orders"
          onRetry={orders.refetch}
          isPending={orders.loading}
        />
      ) : orders.data == null ? (
        <Loader delay={300}>
          <CircularProgress />
        </Loader>
      ) : (
        <Stack spacing="m">
          <ListGroup aria-label="Latest orders">
            {orders.data.map((order) => (
              <ListGroupItem
                key={order.id}
                title={order.name}
                description={order.id}
                end={order.total}
              />
            ))}
          </ListGroup>
          <Button variant="outlined" onClick={orders.refetch}>
            Load again
          </Button>
        </Stack>
      )}
    </Card>
  );
}

/** Another way on, next to the button. */
export function MoreActions() {
  return (
    <LoadError
      title="Could not load the invoice"
      description="The server did not answer. Try again, or go back to the list."
      onRetry={() => {}}
      actions={<Button variant="text">All invoices</Button>}
    />
  );
}

/** Leave out `onRetry` when a new try can not help. */
export function NoAccess() {
  return (
    <LoadError
      size="s"
      title="You can not see this report"
      description="Ask the owner to share it with you."
    />
  );
}
