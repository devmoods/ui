'use client';
import { Button, MessageInput, Stack } from '@devmoods/ui';
import { useState } from 'react';

// A low limit right under a button, a message that fails the first time, and
// one that can always be sent.
export default function MessageLimitsPage() {
  const [taps, setTaps] = useState(0);
  const [tries, setTries] = useState(0);
  const [sent, setSent] = useState('nothing');
  const [times, setTimes] = useState(0);

  return (
    <Stack spacing="none" padding="m">
      <Button onClick={() => setTaps(taps + 1)}>Tapped {taps}</Button>
      <MessageInput
        aria-label="Low"
        defaultValue="Hi"
        maxHeight={24}
        onSubmit={setSent}
      />
      <p>Sent: {sent}</p>
      <MessageInput
        aria-label="Fails first"
        onSubmit={async (text) => {
          setTries(tries + 1);
          await Promise.resolve();
          if (tries === 0) {
            throw new Error('No network');
          }
          setSent(text);
        }}
      />
      <div role="group" aria-label="Always">
        <MessageInput
          aria-label="Kept by the app"
          value="Hello"
          onChange={() => {}}
          onSubmit={() => setTimes((count) => count + 1)}
        />
        <p>Times: {times}</p>
      </div>
    </Stack>
  );
}
