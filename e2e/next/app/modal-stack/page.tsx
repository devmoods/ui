'use client';

import {
  Button,
  CommandPalette,
  ConfirmProvider,
  Dialog,
  DropdownMenu,
  Modal,
  useConfirm,
} from '@devmoods/ui';
import { useState } from 'react';

// Popups beside the Modal they are opened from, not inside it. Closed, they
// keep their portal in the page, and the Modal makes the page inert.
function Editor({ name, dialogFirst }: { name: string; dialogFirst: boolean }) {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [searching, setSearching] = useState(false);
  const dialog = (
    <Dialog
      title={`Delete ${name}?`}
      isOpen={asking}
      onCancel={() => setAsking(false)}
      onConfirm={() => {
        setAsking(false);
        setEditing(false);
      }}
    />
  );

  return (
    <>
      {dialogFirst && dialog}
      <Button onClick={() => setEditing(true)}>Edit {name}</Button>
      <Modal title={name} isOpen={editing} onDismiss={() => setEditing(false)}>
        <Button onClick={() => setAsking(true)}>Delete</Button>
        <Button onClick={() => setSearching(true)}>Search</Button>
      </Modal>
      {!dialogFirst && dialog}
      <CommandPalette
        isOpen={searching}
        onDismiss={() => setSearching(false)}
        items={[{ id: 'oslo', label: 'Oslo' }]}
      />
    </>
  );
}

function Actions() {
  const confirm = useConfirm();
  return (
    <DropdownMenu
      label="Actions"
      items={[
        {
          label: 'Remove',
          action: () => void confirm({ title: 'Remove the file?' }),
        },
      ]}
    />
  );
}

export default function Page() {
  return (
    <ConfirmProvider>
      <main>
        <Editor name="Kari" dialogFirst={false} />
        <Editor name="Ola" dialogFirst />
        <Actions />
      </main>
    </ConfirmProvider>
  );
}
