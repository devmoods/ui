import styles from './PullToRefresh.stories.module.scss';

import { useState } from 'react';
import { HiOutlineArrowPath } from 'react-icons/hi2';

import { Alert } from './Alert';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Loader } from './Loader';
import { PullToRefresh } from './PullToRefresh';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { useQuery } from './useQuery';

export const category = 'layout';

const NAMES = ['Ingrid Moe', 'Ola Nordmann', 'Kari Holm', 'Lars Bakke'];
const TEXTS = [
  'The build is green again.',
  'Can you look at the review?',
  'Lunch at 11:30?',
  'Pushed a fix for the date picker.',
  'The deploy is done.',
];

let nextId = 1;
const makeMessage = (minutesAgo = 0) => {
  const id = nextId++;
  return {
    id,
    name: NAMES[id % NAMES.length],
    text: TEXTS[id % TEXTS.length],
    time: new Date(Date.now() - minutesAgo * 60_000),
  };
};

// Newest first, a few minutes apart.
const makeMessages = (count: number) =>
  Array.from({ length: count }, (_, index) => makeMessage((index + 1) * 7));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Message = ReturnType<typeof makeMessage>;

function Messages({ messages }: { messages: Message[] }) {
  return (
    <ListGroup flush>
      {messages.map((message) => (
        <ListGroupItem
          key={message.id}
          start={<Avatar name={message.name} size={36} aria-hidden />}
          title={message.name}
          description={message.text}
          end={
            <span className="dmk-text-footnote dmk-text-muted">
              {message.time.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          }
        />
      ))}
    </ListGroup>
  );
}

export function Playground() {
  const [speed, setSpeed] = useState<'fast' | 'slow' | 'fails'>('slow');
  const [disabled, setDisabled] = useState(false);
  const [error, setError] = useState(false);
  const [messages, setMessages] = useState(() => makeMessages(12));

  const refresh = async () => {
    setError(false);
    await wait(speed === 'fast' ? 200 : 1500);
    if (speed === 'fails') {
      setError(true);
      return;
    }
    setMessages((current) => [makeMessage(), ...current]);
  };

  const code = jsx(
    'PullToRefresh',
    ['onRefresh={refresh}', disabled && 'disabled'],
    '<Messages />',
  );

  return (
    <>
      <Intro>
        Pull down at the top of the list and let go to load new messages, like
        in a phone app. It only works with touch: open this page on a phone, or
        turn on touch in the browser devtools. <code>onRefresh</code> can return
        a promise, and the spinner shows until it is done. Setting{' '}
        <code>refreshing</code> during a pull cancels that pending refresh.
        Pulling is hidden from mouse and keyboard users, so give them a button
        too.
      </Intro>
      <Intro>
        Added to the home screen, an app has no reload button.{' '}
        <code>ResponsiveSidebarAppLayout</code> and{' '}
        <code>ResponsiveMobileAppLayout</code> then let the user pull down at
        the top of the page to reload it, also from the empty space under a
        short page. Pass <code>onRefresh</code> to the layout to load data again
        instead, or <code>pullToRefresh={'{false}'}</code> to turn it off. A{' '}
        <code>PullToRefresh</code> in the page, like this one, takes the pull
        first, also while it is disabled.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Refresh">
              <Toggles
                name="speed"
                value={speed}
                onChange={setSpeed}
                options={[
                  ['fast', 'Fast'],
                  ['slow', 'Slow'],
                  ['fails', 'Fails'],
                ]}
              />
            </Control>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <div className={styles.phone}>
          <Stack
            horizontal
            justifyContent="space-between"
            alignItems="center"
            className={styles.header}
          >
            <h3 className="dmk-text-headline">Messages</h3>
            <Button variant="text" aria-label="Refresh" onClick={refresh}>
              <HiOutlineArrowPath aria-hidden />
            </Button>
          </Stack>
          {/* Scrollable region must be keyboard focusable (WCAG 2.1.1). */}
          {/* oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex */}
          <PullToRefresh
            tabIndex={0}
            className={styles.scroller}
            onRefresh={refresh}
            disabled={disabled}
          >
            {error && (
              <Alert intent="error" title="Could not load new messages" />
            )}
            <Messages messages={messages} />
          </PullToRefresh>
        </div>
      </PlaygroundLayout>
    </>
  );
}

/**
 * With `useQuery`, call `refetch` and pass `refreshing`, so the spinner
 * shows until the new data is there. `data != null` keeps it hidden on the
 * first load, where a `Loader` shows instead.
 */
export function WithQuery() {
  const messages = useQuery(async () => {
    await wait(1000);
    return [makeMessage(), ...makeMessages(7)];
  }, []);

  return (
    <div className={styles.phone}>
      {/* Scrollable region must be keyboard focusable (WCAG 2.1.1). */}
      {/* oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex */}
      <PullToRefresh
        tabIndex={0}
        className={styles.scroller}
        onRefresh={messages.refetch}
        refreshing={messages.loading && messages.data != null}
      >
        {messages.data == null ? (
          <Loader style={{ minHeight: 200 }}>
            <CircularProgress size={32} />
          </Loader>
        ) : (
          <Messages messages={messages.data} />
        )}
      </PullToRefresh>
    </div>
  );
}
