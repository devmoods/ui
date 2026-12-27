'use client';
import {
  Badge,
  Button,
  MessageInput,
  ScrollToEndButton,
  Stack,
} from '@devmoods/ui';
import { useState } from 'react';

export default function MessageInputPage() {
  const [sent, setSent] = useState<string[]>([]);
  const [isVisible, setVisible] = useState(false);

  return (
    <Stack spacing="m" padding="m" style={{ position: 'relative' }}>
      <div>
        <Badge>Solid</Badge>
        <Badge variant="tinted">Tinted</Badge>
        <Badge variant="tinted" uppercase>
          Loud
        </Badge>
      </div>
      <Button onClick={() => setVisible((visible) => !visible)}>Toggle</Button>
      <ul aria-label="Sent">
        {sent.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <MessageInput
        aria-label="Message"
        start={
          <Button variant="text" icon={<b>+</b>} aria-label="Add a picture" />
        }
        onSubmit={(text) => setSent((messages) => [...messages, text])}
      />
      <div style={{ position: 'relative', height: 120 }}>
        <ScrollToEndButton isVisible={isVisible} />
      </div>
    </Stack>
  );
}
