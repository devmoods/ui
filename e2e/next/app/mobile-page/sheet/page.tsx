'use client';

import { Button, MobilePage, Modal } from '@devmoods/ui';
import { useRef, useState } from 'react';

import { useStatusBarTap } from '../useStatusBarTap';

// A page with a sheet of the library and a native modal dialog over it.
export default function Page() {
  const [sheet, setSheet] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useStatusBarTap();

  return (
    <MobilePage
      data-testid="page"
      title="Files"
      barAppearance="solid"
      end={
        <>
          <Button onClick={() => setSheet(true)}>Sheet</Button>
          <Button onClick={() => dialog.current?.showModal()}>Dialog</Button>
        </>
      }
    >
      {Array.from({ length: 60 }, (_, i) => (
        <p key={i}>File {i + 1}</p>
      ))}
      <Modal
        title="Options"
        sheet
        isOpen={sheet}
        onDismiss={() => setSheet(false)}
      >
        Nothing here
      </Modal>
      <dialog ref={dialog} aria-label="Native">
        <button onClick={() => dialog.current?.close()}>Done</button>
      </dialog>
    </MobilePage>
  );
}
