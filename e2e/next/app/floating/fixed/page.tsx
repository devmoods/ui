'use client';
import { Button, FloatingBar, FloatingButton } from '@devmoods/ui';
import { useState } from 'react';

const nextPadding: Record<number, number> = { 0: 50, 50: 130, 130: 0 };

// The page has a fixed height, so new padding does not change its size.
export default function FixedHeightPage() {
  const [paddingBottom, setPaddingBottom] = useState(0);
  const [rows, setRows] = useState(40);
  const [isSwapped, setSwapped] = useState(false);

  return (
    <main
      style={{
        boxSizing: 'border-box',
        height: 600,
        overflow: 'auto',
        paddingTop: isSwapped ? paddingBottom : 20,
        paddingBottom: isSwapped ? 20 : paddingBottom,
      }}
    >
      {Array.from({ length: rows }, (_, index) => (
        <p key={index}>Note {index + 1}</p>
      ))}
      <FloatingBar as="nav" aria-label="Notes">
        <Button onClick={() => setPaddingBottom((now) => nextPadding[now])}>
          Change padding
        </Button>
        <Button onClick={() => setSwapped(!isSwapped)}>Swap</Button>
        <Button onClick={() => setRows(2)}>Few</Button>
      </FloatingBar>
      <FloatingButton icon={<b>+</b>} aria-label="New note" />
    </main>
  );
}
