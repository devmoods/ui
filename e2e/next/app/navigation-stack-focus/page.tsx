'use client';

import { MobileNavigationStack } from '@devmoods/ui';
import { useState } from 'react';

// A stack in a view of another stack. A button in the inner view pushes
// an outer view, so Back gives focus to the inner view from the outer one.
export default function Page() {
  const [item, setItem] = useState(false);
  const [preview, setPreview] = useState(false);
  const trip = {
    key: 'trip',
    content: (
      <MobileNavigationStack
        data-testid="inner"
        style={{ height: 300 }}
        views={[
          {
            key: 'list',
            content: (
              <button type="button" onClick={() => setItem(true)}>
                Open item
              </button>
            ),
          },
          {
            key: 'item',
            content: (
              <button type="button" onClick={() => setPreview(true)}>
                Show preview
              </button>
            ),
          },
        ].slice(0, item ? 2 : 1)}
        onBack={() => setItem(false)}
      />
    ),
  };
  const shown = {
    key: 'preview',
    content: (
      <button type="button" onClick={() => setPreview(false)}>
        Back
      </button>
    ),
  };
  return (
    <main>
      <MobileNavigationStack
        style={{ height: 550 }}
        views={preview ? [trip, shown] : [trip]}
        onBack={() => setPreview(false)}
      />
    </main>
  );
}
