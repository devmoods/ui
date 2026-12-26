import { useState } from 'react';
import { HiOutlinePhoto, HiOutlineXMark } from 'react-icons/hi2';

import { Button } from './Button';
import { Stack } from './Layout';
import { MessageInput } from './MessageInput';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { useToast } from './Toast';

export const category = 'forms';

export function Playground() {
  const [state, setState] = useState<'normal' | 'pending' | 'disabled'>(
    'normal',
  );
  const [hasStart, setHasStart] = useState(false);
  const toast = useToast();

  const code = jsx('MessageInput', [
    'aria-label="Message"',
    'placeholder="Write a message"',
    hasStart &&
      'start={<Button variant="text" icon={<PhotoIcon />} aria-label="Add a picture" />}',
    state === 'pending' && 'isPending',
    state === 'disabled' && 'disabled',
    'onSubmit={(text) => send(text)}',
  ]);

  return (
    <>
      <Intro>
        A field for a message. It grows with the text, and then scrolls. Enter
        sends, and Shift+Enter gives a new line. The keyboard of a phone stays
        open when the message is sent. Without <code>value</code> the field
        empties itself.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="State">
              <Toggles
                name="state"
                value={state}
                onChange={setState}
                options={[
                  ['normal', 'Normal'],
                  ['pending', 'Pending'],
                  ['disabled', 'Disabled'],
                ]}
              />
            </Control>
            <Switch
              checked={hasStart}
              onChange={(event) => setHasStart(event.currentTarget.checked)}
            >
              Button before the field
            </Switch>
          </>
        }
      >
        <MessageInput
          aria-label="Message"
          placeholder="Write a message"
          start={
            hasStart && (
              <Button
                variant="text"
                icon={<HiOutlinePhoto />}
                aria-label="Add a picture"
                onClick={() => toast({ title: 'Add a picture' })}
              />
            )
          }
          isPending={state === 'pending'}
          disabled={state === 'disabled'}
          onSubmit={(text) => toast({ title: `Sent: ${text}` })}
        />
      </PlaygroundLayout>
    </>
  );
}

/**
 * A picture can be sent without text, so `canSubmit` is `true` when there is
 * one. `onSubmit` returns a promise: the button shows a spinner until it is
 * done, and the text stays if it fails.
 */
export function WithAPicture() {
  const [picture, setPicture] = useState<{ name: string }>();
  const [sent, setSent] = useState<string[]>([]);

  return (
    <Stack spacing="s" style={{ maxWidth: 480 }}>
      <ul aria-label="Sent messages">
        {sent.map((message, index) => (
          // Messages are only added at the end.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>{message}</li>
        ))}
      </ul>
      {picture && (
        <Stack horizontal spacing="s" alignItems="center">
          <span>{picture.name}</span>
          <Button
            variant="text"
            icon={<HiOutlineXMark />}
            aria-label={`Remove ${picture.name}`}
            onClick={() => setPicture(undefined)}
          />
        </Stack>
      )}
      <MessageInput
        label="Message to the shop"
        start={
          <Button
            variant="text"
            icon={<HiOutlinePhoto />}
            aria-label="Add a picture"
            onClick={() => setPicture({ name: 'receipt.jpg' })}
          />
        }
        canSubmit={picture ? true : undefined}
        onSubmit={async (text) => {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          setSent((messages) => [
            ...messages,
            [picture?.name, text.trim()].filter(Boolean).join(': '),
          ]);
          // Not a picture that was added while this was sent.
          setPicture((current) => (current === picture ? undefined : current));
        }}
      />
    </Stack>
  );
}
