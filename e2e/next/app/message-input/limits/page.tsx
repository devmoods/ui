'use client';
import { Button, MessageInput, Stack } from '@devmoods/ui';
import { useState } from 'react';

// A low limit right under a button, and a message that fails the first time.
export default function MessageLimitsPage() {
  const [taps, setTaps] = useState(0);
  const [tries, setTries] = useState(0);
  const [sent, setSent] = useState('nothing');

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
    </Stack>
  );
}
