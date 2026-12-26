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
        <Actions label="Actions" />
        <InShadow />
      </main>
    </ConfirmProvider>
  );
}
