'use client';
import { Button, FloatingBar, FloatingButton } from '@devmoods/ui';
import { useState } from 'react';

// A bar with more in it than there is room for.
export default function FloatingActionsPage() {
  const [last, setLast] = useState('nothing');

  return (
    <main style={{ minHeight: '100dvh' }}>
      <p>Last: {last}</p>
      <FloatingBar as="nav" aria-label="Notes">
        <Button onClick={() => setLast('all')}>
          Show all notes and reminders for this week
        </Button>
        <Button
          intent="neutral"
          icon={<b>…</b>}
          aria-label="More"
          onClick={() => setLast('more')}
        />
      </FloatingBar>
      <FloatingButton
        icon={<b>+</b>}
        aria-label="New note"
        onClick={() => setLast('new')}
      />
    </main>
  );
}
