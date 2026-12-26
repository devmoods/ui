'use client';

import { MobilePage } from '@devmoods/ui';
import { type CSSProperties } from 'react';

const areas = [
  { name: 'Mail', style: {} },
  // Not at the left side of the screen.
  { name: 'Letter', style: { '--safe-area-left': '0px' } as CSSProperties },
];

// Two pages side by side, where the content scrolls and there is no spacing.
export default function Page() {
  return (
    <div style={{ display: 'flex', height: '100dvh' }}>
      {areas.map(({ name, style }) => (
        <div key={name} style={{ flex: 1, overflow: 'auto', ...style }}>
          <MobilePage
            title={name}
            scroll="content"
            toolbar={name === 'Letter' && 'Answer'}
          >
            {/* Keyboard users need focus to scroll it. */}
            {/* oxlint-disable jsx_a11y/no-noninteractive-tabindex */}
            <div
              role="region"
              aria-label={name}
              tabIndex={0}
              style={{ flex: 1, minHeight: 0, overflow: 'auto' }}
            >
              {Array.from({ length: 60 }, (_, i) => (
                <div key={i}>Line {i + 1}</div>
              ))}
            </div>
          </MobilePage>
        </div>
      ))}
    </div>
  );
}
