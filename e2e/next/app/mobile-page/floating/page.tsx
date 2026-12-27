'use client';

import { Button, FloatingBar, FloatingButton, MobilePage } from '@devmoods/ui';
import { type CSSProperties, useState } from 'react';

// A page with a bar over the end of the content, on a phone with a home
// indicator.
export default function Page() {
  const [short, setShort] = useState(false);
  const [hasToolbar, setHasToolbar] = useState(false);

  return (
    <MobilePage
      title="Notes"
      style={{ '--safe-area-bottom': '34px' } as CSSProperties}
      toolbar={hasToolbar && <Button>Send all</Button>}
      end={
        <>
          <Button onClick={() => setHasToolbar(true)}>Toolbar</Button>
          <Button onClick={() => setShort(true)}>Shorter</Button>
        </>
      }
    >
      {Array.from({ length: short ? 2 : 40 }, (_, i) => (
        <p key={i}>
          <a href={`#note-${i + 1}`}>Note {i + 1}</a>
        </p>
      ))}
      <FloatingBar data-testid="bar">
        <span>{short ? 2 : 40} notes</span>
      </FloatingBar>
      <FloatingButton icon={<b>+</b>} aria-label="New note" />
    </MobilePage>
  );
}
