import { useRef, type ReactNode } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { Modal } from './Modal';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  title?: ReactNode;
  children: ReactNode;
  onCancel?: () => void;
  onConfirm?: () => void;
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
  return (
    <Modal
      initialFocusRef={cancelRef}
      title={title}
      className="tx-fade-in"
      isOpen={isOpen}
      onDismiss={onCancel}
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
        <Button onClick={onConfirm} intent={intent}>
          {confirmLabel}
        </Button>
      </Stack>
    </Modal>
  );
}
