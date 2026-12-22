import { useState } from 'react';

import { ALERT_INTENTS, Alert, type AlertIntent } from './Alert';
import { Button } from './Button';
import { Input } from './Input';
import { Stack } from './Layout';
import { Panel } from './Panel';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

const MESSAGES: Record<AlertIntent, { title: string; text: string }> = {
  success: {
    title: 'Changes saved',
    text: 'Your shop page is updated. Customers see the new prices now.',
  },
  error: {
    title: 'Payment failed',
    text: 'The card was declined. Try again, or pay with Vipps.',
  },
  warning: {
    title: 'Your free trial ends on Friday',
    text: 'Choose a plan to keep your orders and customers.',
  },
  info: {
    title: 'You can now send invoices in English',
    text: 'Pick the language for each customer in their settings.',
  },
  none: {
    title: 'Planned maintenance',
    text: 'The shop is closed on Sunday from 02:00 to 04:00.',
  },
};

export function Playground() {
  const [intent, setIntent] = useState<AlertIntent>('error');
  const [description, setDescription] = useState(true);
  const [closable, setClosable] = useState(false);
  const message = MESSAGES[intent];

  const code = jsx(
    'Alert',
    [
      `intent="${intent}"`,
      `title="${message.title}"`,
      closable && 'onClose={() => setOpen(false)}',
    ],
    description ? message.text : undefined,
  );

  return (
    <>
      <Intro>
        An Alert is a message in the page: something went wrong, something needs
        action soon, or something worked. Say what happened in the title, and
        what to do next in the text. Long titles wrap. Use a toast for short
        results that go away by themselves.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Intent">
              <Toggles
                name="intent"
                wrap
                value={intent}
                onChange={setIntent}
                options={ALERT_INTENTS.map(
                  (value) =>
                    [value, value[0].toUpperCase() + value.slice(1)] as const,
                )}
              />
            </Control>
            <Switch
              checked={description}
              onChange={(e) => setDescription(e.currentTarget.checked)}
            >
              Text
            </Switch>
            <Switch
              checked={closable}
              onChange={(e) => setClosable(e.currentTarget.checked)}
            >
              Close button
            </Switch>
          </>
        }
      >
        <Alert
          intent={intent}
          title={message.title}
          onClose={closable ? () => setClosable(false) : undefined}
        >
          {description ? message.text : undefined}
        </Alert>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A failed payment with a way to fix it. `role="alert"` makes screen
 * readers read it out when it shows up.
 */
export function PaymentFailed() {
  const [state, setState] = useState<'failed' | 'retrying' | 'paid'>('failed');

  function retry() {
    setState('retrying');
    setTimeout(() => setState('paid'), 1200);
  }

  if (state === 'paid') {
    return (
      <Stack spacing="m" alignItems="flex-start">
        <Alert role="status" intent="success" title="Payment received">
          Thank you! Order #1043 is on its way to Storgata 12, Oslo.
        </Alert>
        <Button variant="outlined" onClick={() => setState('failed')}>
          Show the error again
        </Button>
      </Stack>
    );
  }

  return (
    <Alert role="alert" intent="error" title="Payment failed">
      <Stack spacing="m">
        <span>
          Your card ending in 4242 was declined. Order #1043 (649 kr) is not
          paid yet.
        </span>
        <Stack horizontal wrap spacing="s">
          <Button onClick={retry} isPending={state === 'retrying'}>
            Try again
          </Button>
          <Button variant="outlined">Pay with Vipps</Button>
        </Stack>
      </Stack>
    </Alert>
  );
}

/**
 * A trial that ends soon, on top of a dashboard. The user can close it,
 * so it does not get in the way.
 */
export function TrialEndsSoon() {
  const [open, setOpen] = useState(true);

  return (
    <Stack spacing="m">
      {open ? (
        <Alert
          intent="warning"
          title="Your free trial ends on Friday"
          onClose={() => setOpen(false)}
        >
          <Stack spacing="s" alignItems="flex-start">
            <span>
              Your trial ends in 3 days. After that, new orders stop. Plans
              start at 99 kr a month.
            </span>
            <Button as="a" href="#plans">
              Choose a plan
            </Button>
          </Stack>
        </Alert>
      ) : (
        <Button
          variant="outlined"
          onClick={() => setOpen(true)}
          style={{ alignSelf: 'flex-start' }}
        >
          Show the message again
        </Button>
      )}
      <Panel>
        <h2 className="dmk-text-headline">Today</h2>
        <p className="dmk-text-muted">12 orders, 8 450 kr in sales.</p>
      </Panel>
    </Stack>
  );
}

/**
 * Show what happened after the user saved a form. `role="status"` is
 * read out without breaking into what the user is doing.
 */
export function SavedForm() {
  const [saved, setSaved] = useState(false);

  return (
    <Panel style={{ maxWidth: 480 }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSaved(true);
        }}
      >
        <Input
          label="Shop name"
          defaultValue="Fjellstua Bakeri"
          onChange={() => setSaved(false)}
        />
        {/* The status element is always there, so the message is read out
            when it shows up. It has no margin when it is empty. */}
        <div role="status">
          {saved && (
            <Alert
              className="dmk-margin-top-m"
              intent="success"
              title="Changes saved"
              onClose={() => setSaved(false)}
            />
          )}
        </div>
        <Stack horizontal justifyContent="flex-end" marginTop="m">
          <Button type="submit">Save</Button>
        </Stack>
      </form>
    </Panel>
  );
}

/** One message for each intent. Pick the intent from what the user must do. */
export function Intents() {
  return (
    <Stack spacing="m">
      {ALERT_INTENTS.map((intent) => (
        <Alert key={intent} intent={intent} title={MESSAGES[intent].title}>
          {MESSAGES[intent].text}
        </Alert>
      ))}
    </Stack>
  );
}

/**
 * A short message needs no title. The text sits next to the icon, and a
 * long text wraps under itself, not under the icon.
 */
export function WithoutTitle() {
  const [showError, setShowError] = useState(true);
  return (
    <Stack spacing="m">
      <Alert intent="success">Saved.</Alert>
      {showError ? (
        <Alert intent="error" onClose={() => setShowError(false)}>
          Could not save the order. Check your connection, and try again in a
          minute.
        </Alert>
      ) : (
        <Button onClick={() => setShowError(true)}>Show the error again</Button>
      )}
    </Stack>
  );
}

/**
 * An error with the details support asks for. A URL or an id has no
 * spaces, and wraps inside the alert instead of making the page scroll
 * sideways on a phone.
 */
export function ErrorWithDetails() {
  return (
    <Alert intent="error" title="Could not send the invoice">
      <p>
        No answer from
        https://api.fjellstua.no/v2/invoices/2026-1043/send?channel=ehf&retry=3
      </p>
      <p>
        Request id:
        7f3c9a1e2b4d4f6a8c0e1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b
      </p>
    </Alert>
  );
}
