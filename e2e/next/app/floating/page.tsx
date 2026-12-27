'use client';
import {
  Button,
  Checkbox,
  FloatingBar,
  FloatingButton,
  Input,
} from '@devmoods/ui';
import { useState } from 'react';

// The window scrolls, and the page has padding of its own.
export default function FloatingPage() {
  const [rows, setRows] = useState(40);

  return (
    <main style={{ minHeight: '100dvh', padding: '16px 24px 40px' }}>
      <h1>Notes</h1>
      <Input label="Search" name="search" />
      <Checkbox>Only mine</Checkbox>
      <Button onClick={() => setRows((count) => (count === 40 ? 2 : 40))}>
        Change length
      </Button>
      {Array.from({ length: rows }, (_, index) => (
        <p key={index} style={{ margin: 0, padding: '12px 0' }}>
          <a href={`#note-${index + 1}`}>Note {index + 1}</a>
        </p>
      ))}
      <FloatingBar as="nav" aria-label="Notes">
        <span>{rows} notes</span>
        <Button intent="neutral" icon={<b>…</b>} aria-label="More" />
      </FloatingBar>
      <FloatingButton icon={<b>+</b>} aria-label="New note" indicator />
    </main>
  );
}
