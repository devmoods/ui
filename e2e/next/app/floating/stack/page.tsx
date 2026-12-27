'use client';
import {
  Button,
  FloatingBar,
  FloatingButton,
  Input,
  MobileNavigationStack,
  Stack,
} from '@devmoods/ui';
import { type CSSProperties, useState } from 'react';

// A view of the stack scrolls. The bar has a field of its own, and the phone
// has a home indicator.
export default function FloatingStackPage() {
  const [isOpen, setOpen] = useState(false);

  const list = (
    <>
      <Stack spacing="m" padding="m">
        <Input label="Search" name="search" />
        <Button onClick={() => setOpen(true)}>Open</Button>
        {Array.from({ length: 40 }, (_, index) => (
          <p key={index}>Note {index + 1}</p>
        ))}
        <Input label="Comment" name="comment" />
      </Stack>
      <FloatingBar as="nav" aria-label="Notes">
        <Input aria-label="Filter" name="filter" size={120} />
        <span>A status that is much too long for the bar</span>
      </FloatingBar>
      <FloatingButton icon={<b>+</b>} aria-label="New note" />
    </>
  );
  const note = (
    <>
      <Input label="Title" name="title" autoFocus />
      <FloatingButton icon={<b>✓</b>} aria-label="Save" />
    </>
  );

  return (
    <MobileNavigationStack
      style={{ '--safe-area-bottom': '34px' } as CSSProperties}
      views={[
        { key: 'list', content: list },
        ...(isOpen ? [{ key: 'note', content: note }] : []),
      ]}
      onBack={() => setOpen(false)}
      avoidKeyboard
    />
  );
}
