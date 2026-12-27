'use client';

import {
  Button,
  MessageInput,
  MobilePage,
  ScrollToEndButton,
  useStickToEnd,
} from '@devmoods/ui';
import { useRef, useState } from 'react';

// Has nothing to show now, but React can not tell that to the page.
function Status() {
  return null;
}

// ScrollToEndButton over the messages, with what useStickToEnd knows.
export default function Page() {
  const [messages, setMessages] = useState(() =>
    Array.from({ length: 60 }, (_, i) => `Message ${i + 1}`),
  );
  const list = useRef<HTMLDivElement>(null);
  const { atEnd, scrollToEnd } = useStickToEnd(list);
  const add = () => setMessages((all) => [...all, `Message ${all.length + 1}`]);

  return (
    <MobilePage
      title="Ingrid Moe"
      scroll="content"
      start={<Status />}
      end={<Button onClick={add}>Get one</Button>}
      toolbar={<MessageInput aria-label="Message" onSubmit={add} />}
    >
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        {/* Keyboard users need focus to scroll it. */}
        {/* oxlint-disable jsx_a11y/no-noninteractive-tabindex */}
        <div
          ref={list}
          role="log"
          aria-label="Messages"
          tabIndex={0}
          style={{ flex: 1, minHeight: 0, overflow: 'auto' }}
        >
          {messages.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
        <ScrollToEndButton isVisible={!atEnd} onClick={scrollToEnd} />
      </div>
    </MobilePage>
  );
}
