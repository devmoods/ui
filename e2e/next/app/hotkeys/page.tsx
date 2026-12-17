'use client';

import { Button, Input, Modal, Tooltip, useHotkeys } from '@devmoods/ui';
import { useRef, useState } from 'react';

// Shortcuts for the whole page, one inside a Modal with `target`, and a
// panel around a native modal <dialog> with one more inside it. Each
// shortcut writes to the log.
export default function Page() {
  const [log, setLog] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const add = (entry: string) => setLog((previous) => [...previous, entry]);

  useHotkeys('mod+k', () => add('palette'), { ignoreInputs: false });
  useHotkeys('/', () => searchRef.current?.focus());
  useHotkeys(['?', 'g', 'space', 'arrowdown'], (_event, hotkey) => add(hotkey));
  useHotkeys(['delete', 'escape'], (_event, hotkey) => add(`panel ${hotkey}`), {
    target: panelRef,
  });
  useHotkeys('x', () => add('dialog x'), { target: formRef });

  return (
    <main>
      <output id="log">{log.join(',')}</output>
      <Input ref={searchRef} type="search" label="Search" />
      <label>
        <input type="checkbox" /> Agree
      </label>
      <label>
        <input type="radio" name="size" defaultChecked /> Small
      </label>
      <label>
        <input type="radio" name="size" /> Large
      </label>
      <Button onClick={() => setModalOpen(true)}>Open modal</Button>
      <div ref={panelRef}>
        <Tooltip title="Opens a native dialog">
          <Button onClick={() => dialogRef.current?.showModal()}>
            Open dialog
          </Button>
        </Tooltip>
        <dialog ref={dialogRef} aria-label="Native">
          <form ref={formRef}>
            <button type="button" onClick={() => dialogRef.current?.close()}>
              Close dialog
            </button>
          </form>
        </dialog>
      </div>
      {/* A closed menu that stays in the page does not stop shortcuts. */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Closed menu"
        style={{ display: 'none' }}
      />
      <Modal
        isOpen={modalOpen}
        onDismiss={() => setModalOpen(false)}
        title="Edit"
      >
        <EditForm onN={() => add('modal n')} />
      </Modal>
    </main>
  );
}

// Inside the Modal: a `target` there runs while the page's hooks wait.
function EditForm({ onN }: { onN: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  useHotkeys('n', onN, { target: formRef });
  return (
    <form ref={formRef}>
      <Button>Save</Button>
    </form>
  );
}
