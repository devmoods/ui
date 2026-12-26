'use client';

import {
  Button,
  MobilePage,
  scrollPageToTop,
  useStickToEnd,
} from '@devmoods/ui';
import { useRef, useState } from 'react';

const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"/>',
)}`;

// The messages scroll, and not the page.
export default function Page() {
  const [messages, setMessages] = useState(() =>
    Array.from({ length: 60 }, (_, i) => `Message ${i + 1}`),
  );
  const [hasPicture, setHasPicture] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const { atEnd, scrollToEnd } = useStickToEnd(list);

  return (
    <MobilePage
      data-testid="page"
      title="Ingrid Moe"
      scroll="content"
      end={
        <Button variant="outlined" onClick={scrollPageToTop}>
          Top
        </Button>
      }
      toolbar={
        <>
          <Button
            onClick={() =>
              setMessages((all) => [...all, `Message ${all.length + 1}`])
            }
          >
            Send
          </Button>
          <Button onClick={() => setHasPicture(true)}>Picture</Button>
          {!atEnd && <Button onClick={scrollToEnd}>Latest</Button>}
        </>
      }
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
        {hasPicture && <img src={picture} alt="The beach" />}
        <details>
          <summary>Older</summary>
          <div style={{ height: 300 }}>From last year</div>
        </details>
      </div>
    </MobilePage>
  );
}
