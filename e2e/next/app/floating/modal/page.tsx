'use client';
import { FloatingBar, FloatingButton, Input, Modal } from '@devmoods/ui';
import { useState } from 'react';

// The main use of the button: it opens something with a field.
export default function FloatingModalPage() {
  const [open, setOpen] = useState<'sheet' | 'center' | 'drawer' | null>(null);

  return (
    <main style={{ minHeight: '100dvh' }}>
      {(['sheet', 'center', 'drawer'] as const).map((kind) => (
        <Modal
          key={kind}
          title={kind}
          isOpen={open === kind}
          placement={
            { sheet: 'bottom', center: 'center', drawer: 'right' }[kind] as
              | 'bottom'
              | 'center'
              | 'right'
          }
          onDismiss={() => setOpen(null)}
        >
          <Input label="Text" name={kind} />
          <FloatingBar as="nav" aria-label={`Bar in ${kind}`}>
            14 notes
          </FloatingBar>
        </Modal>
      ))}
      <FloatingBar as="nav" aria-label="Notes">
        <button onClick={() => setOpen('center')}>Center</button>
        <button onClick={() => setOpen('drawer')}>Drawer</button>
      </FloatingBar>
      <FloatingButton
        icon={<b>+</b>}
        aria-label="New note"
        onClick={() => setOpen('sheet')}
      />
    </main>
  );
}
