'use client';

import {
  Button,
  Modal,
  Popover,
  Sparkline,
  Stack,
  useActionSheet,
} from '@devmoods/ui';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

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

function FixedModal() {
  const [working, setWorking] = useState(false);
  const [mounted, setMounted] = useState(false);
  return (
    <>
      <Button onClick={() => setMounted(true)}>Mount fixed</Button>
      <dialog aria-label="Parent">
        {!mounted && (
          <Button onClick={() => setMounted(true)}>Start work</Button>
        )}
        {mounted && (
          <Modal title="Working">
            {working ? (
              <span>Processing</span>
            ) : (
              <button type="button" onClick={() => setWorking(true)}>
                Inside
              </button>
            )}
            <dialog aria-label="Above">
              <button type="button">Top</button>
            </dialog>
          </Modal>
        )}
      </dialog>
    </>
  );
}

function ChartDialogs() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shadow, setShadow] = useState<ShadowRoot>();
  const content = (
    <div style={{ width: 160 }}>
      <button type="button">Details</button>
      <Sparkline aria-label="Price" data={[10, 20]} />
    </div>
  );

  return (
    <>
      <Popover content={content} title="Price history">
        <Button>Open chart popover</Button>
      </Popover>
      <Button onClick={() => dialog.current?.showModal()}>
        Open shadow chart
      </Button>
      <dialog ref={dialog} aria-label="Price history">
        <div
          ref={(host) => {
            if (host && !host.shadowRoot) {
              setShadow(host.attachShadow({ mode: 'open' }));
            }
          }}
        />
        {shadow && createPortal(content, shadow)}
      </dialog>
    </>
  );
}

export default function TopLayerPage() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const choose = useActionSheet();
  const [action, setAction] = useState<string | null>();
  const [nextDialog, setNextDialog] = useState(false);
  const [nextAction, setNextAction] = useState<string | null>();
  const [shadow, setShadow] = useState<ShadowRoot>();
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
      <FixedModal />
      <Button onClick={() => dialogRef.current?.showModal()}>
        Open dialog
      </Button>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <dialog
          ref={dialogRef}
          aria-label="Native dialog"
          onClose={() => setNextDialog(true)}
        >
          <Button onClick={more}>More</Button>
          <output aria-label="Chosen action">
            {action === null ? 'cancelled' : action}
          </output>
          <Inner name="dialog" />
          <Button type="submit">Save</Button>
          <output aria-label="Form status">
            {submitted ? 'Saved' : 'Editing'}
          </output>
        </dialog>
        {nextDialog && (
          <dialog aria-label="Next dialog" ref={(node) => node?.showModal()}>
            <Button
              onClick={async () => {
                setNextAction(
                  await choose({
                    title: 'File actions',
                    actions: [{ id: 'export', label: 'Download' }],
                  }),
                );
              }}
            >
              File menu
            </Button>
            <output aria-label="File action">{nextAction}</output>
          </dialog>
        )}
      </form>

      <button type="button" onClick={more}>
        <span>Page actions</span>
      </button>
      <div
        ref={(host) => {
          if (host && !host.shadowRoot) {
            setShadow(host.attachShadow({ mode: 'open' }));
          }
        }}
      />
      {shadow &&
        createPortal(
          <button type="button" onClick={more}>
            Shadow actions
          </button>,
          shadow,
        )}

      <button type="button" popoverTarget="native-popover">
        Open popover
      </button>
      <div id="native-popover" popover="auto" aria-label="Native popover">
        <Inner name="popover" />
      </div>
      <ChartDialogs />
    </Stack>
  );
}
