import { useState } from 'react';

import { type AlertIntent } from './Alert';
import { Button } from './Button';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
} from './storybook/Playground';
import { ToastProvider, useToast } from './Toast';

export const category = 'layout';

const MESSAGES: Record<
  AlertIntent,
  { button: string; title: string; description: string; action: string }
> = {
  success: {
    button: 'Save changes',
    title: 'Changes saved',
    description: 'Your shop page is updated.',
    action: 'View page',
  },
  error: {
    button: 'Save changes',
    title: 'Could not save',
    description: 'Check your connection and try again.',
    action: 'Try again',
  },
  warning: {
    button: 'Check payment card',
    title: 'Your card expires soon',
    description: 'Add a new card before 1 January.',
    action: 'Add card',
  },
  info: {
    button: 'Check for updates',
    title: 'New version',
    description: 'Reload the page to get the latest changes.',
    action: 'Reload',
  },
  none: {
    button: 'Copy link',
    title: 'Link copied',
    description: 'Paste it anywhere to share the product.',
    action: 'Open link',
  },
};

// "Add card" -> "addCard", a function name for the code example.
const camelCase = (text: string) =>
  text
    .toLowerCase()
    .replace(/ (\w)/g, (_, letter: string) => letter.toUpperCase());

export function Playground() {
  const toast = useToast();
  const [intent, setIntent] = useState<AlertIntent>('success');
  const [duration, setDuration] = useState<'4000' | '10000' | 'Infinity'>(
    '10000',
  );
  const [withAction, setWithAction] = useState<'no' | 'yes'>('no');
  const { button, title, description, action } = MESSAGES[intent];

  const options = [
    `title: '${title}'`,
    `description: '${description}'`,
    intent !== 'success' && `intent: '${intent}'`,
    duration !== '10000' && `duration: ${duration}`,
    withAction === 'yes' &&
      `action: { label: '${action}', onClick: ${camelCase(action)} }`,
  ].filter(Boolean);

  const code = `const toast = useToast();

toast({
  ${options.join(',\n  ')},
});`;

  return (
    <>
      <Intro>
        A toast is a short message that comes and goes by itself, like “Changes
        saved”. It does not stop the user. Put one <code>ToastProvider</code> at
        the root of the app, and call <code>useToast()</code> where something
        happens. Hover or focus a toast to keep it, and swipe it away on a
        phone. Screen readers read it out.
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
                options={[
                  ['success', 'Success'],
                  ['error', 'Error'],
                  ['warning', 'Warning'],
                  ['info', 'Info'],
                  ['none', 'None'],
                ]}
              />
            </Control>
            <Control label="Duration">
              <Toggles
                name="duration"
                value={duration}
                onChange={setDuration}
                options={[
                  ['4000', '4 s'],
                  ['10000', '10 s'],
                  ['Infinity', 'Until closed'],
                ]}
              />
            </Control>
            <Control label="Action">
              <Toggles
                name="action"
                value={withAction}
                onChange={setWithAction}
                options={[
                  ['no', 'No'],
                  ['yes', 'Yes'],
                ]}
              />
            </Control>
          </>
        }
      >
        <Button
          onClick={() =>
            toast({
              title,
              description,
              intent,
              duration: Number(duration),
              action:
                withAction === 'yes'
                  ? { label: action, onClick: () => {} }
                  : undefined,
            })
          }
        >
          {button}
        </Button>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Set how long toasts show once, on the `ToastProvider` of the app. Good news
 * can go fast, and an error must stay long enough to read. A toast with an
 * action shows for at least 10 seconds, so there is time to click it. The
 * `duration` of one toast still wins.
 */
export function DurationForTheApp() {
  return (
    <ToastProvider duration={{ success: 4000, error: 8000 }}>
      <SaveButtons />
    </ToastProvider>
  );
}

function SaveButtons() {
  const toast = useToast();

  return (
    <Stack horizontal wrap spacing="m">
      <Button onClick={() => toast({ title: 'Changes saved' })}>
        Save (4 s)
      </Button>
      <Button
        onClick={() =>
          toast({
            title: 'Could not save',
            description: 'Check your connection and try again.',
            intent: 'error',
          })
        }
      >
        Save without network (8 s)
      </Button>
      <Button
        onClick={() =>
          toast({
            title: 'Message archived',
            action: { label: 'Undo', onClick: () => {} },
          })
        }
      >
        Archive with Undo (10 s)
      </Button>
    </Stack>
  );
}

/**
 * Remove right away and offer to undo, instead of asking "Are you sure?"
 * first. The toast closes when the action is clicked. The list has its own
 * `ToastProvider`, so its Undo toasts go away with the list and can not
 * undo into a list that is gone.
 */
export function WithUndo() {
  return (
    <ToastProvider>
      <ShoppingList />
    </ToastProvider>
  );
}

function ShoppingList() {
  const toast = useToast();
  const [items, setItems] = useState(['Milk', 'Bread', 'Coffee', 'Apples']);

  const remove = (item: string) => {
    const index = items.indexOf(item);
    setItems((current) => current.filter((i) => i !== item));
    toast({
      title: 'Item removed',
      description: item,
      intent: 'none',
      action: {
        label: 'Undo',
        onClick: () =>
          setItems((current) => [
            ...current.slice(0, index),
            item,
            ...current.slice(index),
          ]),
      },
    });
  };

  return (
    <ListGroup style={{ maxWidth: 400 }}>
      {items.map((item) => (
        <ListGroupItem
          key={item}
          title={item}
          end={
            <Button
              variant="text"
              intent="danger"
              aria-label={`Remove ${item}`}
              onClick={() => remove(item)}
            >
              Remove
            </Button>
          }
        />
      ))}
    </ListGroup>
  );
}
