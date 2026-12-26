'use client';

import { Button, Input, MobilePage } from '@devmoods/ui';
import { useState } from 'react';

import { useStatusBarTap } from './useStatusBarTap';

// A page that scrolls with the window, with everything in the bars.
export default function Page() {
  const [count, setCount] = useState(0);
  const [short, setShort] = useState(false);
  useStatusBarTap();

  return (
    // A test makes this the box that scrolls. The parent of the page is body
    // without it, and that gives its scrolling to the window.
    <div data-testid="box">
      <MobilePage
        data-testid="page"
        title="Messages"
        subtitle={`Refreshed ${count} times`}
        largeTitle
        onBack={() => setShort(false)}
        end={
          <Button variant="outlined" onClick={() => setShort(true)}>
            Shorter
          </Button>
        }
        toolbar={<Input aria-label="Reply" />}
        onRefresh={() => setCount((last) => last + 1)}
      >
        <p>
          <span>A note</span>
        </p>
        {Array.from({ length: short ? 2 : 40 }, (_, i) => (
          <p key={i}>
            <a href={`#row-${i + 1}`}>Row {i + 1}</a>
          </p>
        ))}
      </MobilePage>
    </div>
  );
}
