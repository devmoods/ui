'use client';

import { Button, Modal, Stack, useActionSheet } from '@devmoods/ui';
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
  const choose = useActionSheet();
  const [action, setAction] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function more() {
    setAction(
      await choose({
        title: 'Project actions',
        searchable: true,
        actions: [
          { id: 'duplicate', label: 'Make a copy' },
          { id: 'relocate', label: 'Move' },
        ],
      }),
    );
  }

  return (
    <Stack spacing="l">
      <Button onClick={() => dialogRef.current?.showModal()}>
        Open dialog
      </Button>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <dialog ref={dialogRef} aria-label="Native dialog">
          <Button onClick={more}>More</Button>
          <output aria-label="Chosen action">{action}</output>
          <Inner name="dialog" />
          <Button type="submit">Save</Button>
          <output aria-label="Form status">
            {submitted ? 'Saved' : 'Editing'}
          </output>
        </dialog>
      </form>

      <button type="button" popoverTarget="native-popover">
        Open popover
      </button>
      <div id="native-popover" popover="auto" aria-label="Native popover">
        <Inner name="popover" />
      </div>
    </Stack>
  );
}
