'use client';

import { Button, Input, Modal, useHotkeys } from '@devmoods/ui';
import { useRef, useState } from 'react';

// Shortcuts for the whole page, one inside a Modal with `target`, and a
// native modal <dialog>. Each shortcut writes to the log.
export default function Page() {
  const [log, setLog] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const add = (entry: string) => setLog((previous) => [...previous, entry]);

  useHotkeys('mod+k', () => add('palette'), { ignoreInputs: false });
  useHotkeys('/', () => searchRef.current?.focus());
  useHotkeys(['?', 'g'], (_event, hotkey) => add(hotkey));

  return (
    <main>
      <output id="log">{log.join(',')}</output>
      <Input ref={searchRef} type="search" label="Search" />
      <Button onClick={() => setModalOpen(true)}>Open modal</Button>
      <Button onClick={() => dialogRef.current?.showModal()}>
        Open dialog
      </Button>
      <Modal
        isOpen={modalOpen}
        onDismiss={() => setModalOpen(false)}
        title="Edit"
      >
        <EditForm onN={() => add('modal n')} />
      </Modal>
      <dialog ref={dialogRef} aria-label="Native">
        <button type="button" onClick={() => dialogRef.current?.close()}>
          Close dialog
        </button>
      </dialog>
    </main>
  );
}

// Inside the Modal, so `target` is rendered when the hook starts.
function EditForm({ onN }: { onN: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  useHotkeys('n', onN, { target: formRef });
  return (
    <form ref={formRef}>
      <Button>Save</Button>
    </form>
  );
}
