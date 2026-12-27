'use client';

import { Button, FloatingBar, MobilePage, Stack } from '@devmoods/ui';

// A list that scrolls itself between the bars of the page, with a bar over it.
export default function Page() {
  return (
    <MobilePage
      title="Notes"
      scroll="content"
      toolbar={<Button>Send all</Button>}
    >
      <div
        data-testid="list"
        style={{ flex: 1, minHeight: 0, overflow: 'auto' }}
      >
        <Stack spacing="s">
          {Array.from({ length: 40 }, (_, i) => (
            <p key={i}>Note {i + 1}</p>
          ))}
          <Button>Older notes</Button>
          <FloatingBar data-testid="bar">
            <span>40 notes</span>
          </FloatingBar>
        </Stack>
      </div>
    </MobilePage>
  );
}
