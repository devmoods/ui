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
import { createPortal } from 'react-dom';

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
        <input
          aria-label="Nickname"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              event.currentTarget.value = '';
            }
          }}
        />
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

// The Modal is not in the page before it opens, and is removed when the
// question deletes the item.
function Item() {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);

  return (
    <>
      <Button onClick={() => setEditing(true)}>Edit item</Button>
      {editing && (
        <Modal title="Item" isOpen onDismiss={() => setEditing(false)}>
          <Button onClick={() => setAsking(true)}>Delete</Button>
        </Modal>
      )}
      <Dialog
        title="Delete the item?"
        isOpen={asking}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          setEditing(false);
        }}
      />
    </>
  );
}

// One modal closes as the other opens. The second is first in the page.
function Steps() {
  const [step, setStep] = useState(0);

  return (
    <>
      <Modal title="Step 2" isOpen={step === 2} onDismiss={() => setStep(0)}>
        <Button onClick={() => setStep(1)}>Back</Button>
      </Modal>
      <Button onClick={() => setStep(1)}>Sign up</Button>
      <Modal title="Step 1" isOpen={step === 1} onDismiss={() => setStep(0)}>
        <Button onClick={() => setStep(2)}>Next</Button>
      </Modal>
    </>
  );
}

// The order can close and open again while the receipt is open on top of it.
function Order({ name, orderFirst }: { name: string; orderFirst: boolean }) {
  const [ordering, setOrdering] = useState(false);
  const [paid, setPaid] = useState(false);
  const [clicks, setClicks] = useState(0);
  const order = (
    <Modal
      title={`${name} order`}
      isOpen={ordering}
      onDismiss={() => setOrdering(false)}
    >
      <Button onClick={() => setPaid(true)}>Pay</Button>
      <Button onClick={() => setClicks((count) => count + 1)}>Count</Button>
      <p>{clicks} click</p>
    </Modal>
  );

  return (
    <>
      {orderFirst && order}
      <Button onClick={() => setOrdering(true)}>{name} order</Button>
      <Modal
        title={`${name} receipt`}
        isOpen={paid}
        onDismiss={() => setPaid(false)}
      >
        <Button onClick={() => setOrdering(false)}>Close the order</Button>
        <Button onClick={() => setOrdering(true)}>Open the order</Button>
        <Button onClick={() => setPaid(false)}>Done</Button>
      </Modal>
      {!orderFirst && order}
    </>
  );
}

function Actions({ label }: { label: string }) {
  const confirm = useConfirm();
  return (
    <DropdownMenu
      label={label}
      items={[
        {
          label: 'Remove',
          action: () => void confirm({ title: 'Remove the file?' }),
        },
      ]}
    />
  );
}

// The same inside a web component, in a native dialog. The styles of the page
// do not go into a shadow root, so it gets a copy.
function InShadow() {
  const [shadow, setShadow] = useState<ShadowRoot>();

  function openDialog() {
    const styles = new CSSStyleSheet();
    styles.replaceSync(
      [...document.styleSheets]
        .flatMap((sheet) => [...sheet.cssRules])
        .map((rule) => rule.cssText)
        .join('\n'),
    );
    shadow!.adoptedStyleSheets = [styles];
    shadow!.querySelector('dialog')!.showModal();
  }

  return (
    <>
      <Button onClick={openDialog}>Web component</Button>
      <div
        ref={(host) => {
          if (host && !host.shadowRoot) {
            setShadow(host.attachShadow({ mode: 'open' }));
          }
        }}
      />
      {shadow &&
        createPortal(
          <dialog aria-label="Native">
            <Editor name="Nora" dialogFirst />
            <Actions label="Shadow actions" />
          </dialog>,
          shadow,
        )}
    </>
  );
}

export default function Page() {
  return (
    <ConfirmProvider>
      <main>
        <Editor name="Kari" dialogFirst={false} />
        <Editor name="Ola" dialogFirst />
        <Item />
        <Steps />
        <Order name="First" orderFirst />
        <Order name="Last" orderFirst={false} />
        <Actions label="Actions" />
        <InShadow />
      </main>
    </ConfirmProvider>
  );
}
