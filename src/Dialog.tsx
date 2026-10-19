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
  isOpen: boolean;
}

export function Dialog({
  intent = 'none',
  title,
  isOpen,
  onCancel,
  onConfirm,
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
          Cancel
        </Button>
        <Button onClick={onConfirm} intent={intent}>
          Confirm
        </Button>
      </Stack>
    </Modal>
  );
}
