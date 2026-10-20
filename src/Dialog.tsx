import { useRef, useState, type ReactNode } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { Modal } from './Modal';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  title?: ReactNode;
  children: ReactNode;
  onCancel?: () => void;
  /**
   * Called when the user confirms. When it returns a promise, the confirm
   * button shows as pending until the promise settles. Handle errors inside
   * it, for example by showing a message.
   */
  onConfirm?: () => void | Promise<unknown>;
  /** Text on the confirm button. Say what happens, like "Delete customer". */
  confirmLabel?: ReactNode;
  /** Text on the cancel button. */
  cancelLabel?: ReactNode;
  isOpen: boolean;
}

export function Dialog({
  intent = 'none',
  title,
  isOpen,
  onCancel,
  onConfirm,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  children,
}: DialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [isPending, setPending] = useState(false);

  const confirm = () => {
    const result = onConfirm?.();
    if (result instanceof Promise) {
      setPending(true);
      const done = () => setPending(false);
      result.then(done, done);
    }
  };

  return (
    <Modal
      initialFocusRef={cancelRef}
      title={title}
      className="tx-fade-in"
      isOpen={isOpen}
      onDismiss={onCancel}
      hideCloseButton
    >
      {children}

      <Stack
        horizontal
        spacing="s"
        marginTop="l"
        style={{ flexDirection: 'row-reverse' }}
        justifyContent="flex-end"
      >
        <Button ref={cancelRef} variant="text" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button onClick={confirm} intent={intent} isPending={isPending}>
          {confirmLabel}
        </Button>
      </Stack>
    </Modal>
  );
}
