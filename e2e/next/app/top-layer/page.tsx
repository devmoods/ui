'use client';

import { Button, Modal, Stack } from '@devmoods/ui';
import { useRef, useState } from 'react';

// A Modal opened from a native <dialog> or [popover]. Both are in the top
// layer, and a modal <dialog> makes the rest of the page inert.
function Inner({ name }: { name: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [answer, setAnswer] = useState('none');
  return (
    <Stack spacing="s">
      <Button onClick={() => setIsOpen(true)}>Delete in {name}</Button>
      <output aria-label={`Answer in ${name}`}>{answer}</output>
      <Modal
        title={`Delete in ${name}?`}
        isOpen={isOpen}
        onDismiss={() => setIsOpen(false)}
      >
        <Button
          onClick={() => {
            setAnswer('yes');
            setIsOpen(false);
          }}
        >
          Yes
        </Button>
      </Modal>
    </Stack>
  );
}

export default function TopLayerPage() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <Stack spacing="l">
      <Button onClick={() => dialogRef.current?.showModal()}>
        Open dialog
      </Button>
      <dialog ref={dialogRef} aria-label="Native dialog">
        <Inner name="dialog" />
      </dialog>

      <button type="button" popoverTarget="native-popover">
        Open popover
      </button>
      <div id="native-popover" popover="auto" aria-label="Native popover">
        <Inner name="popover" />
      </div>
    </Stack>
  );
}
