import * as React from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { Modal } from './Modal';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  title?: React.ReactNode;
  children: React.ReactNode;
  onCancel?: () => void;
  onConfirm?: () => void;
}

export function Dialog({
  intent = 'none',
  title,
  onCancel,
  onConfirm,
  children
}: DialogProps) {
  const cancelRef = React.useRef();

  return (
    <Modal
      initialFocusRef={cancelRef}
      title={title}
      ariaLabel="Confirm Action"
      className="tx-fade-in-bottom"
      isOpen
    >
      {children}

      <Stack horizontal spacing="s" marginTop="l">
        <Button onClick={onConfirm} intent={intent}>
          Confirm
        </Button>
        <Button ref={cancelRef} variant="text" onClick={onCancel}>
          Cancel
        </Button>
      </Stack>
    </Modal>
  );
}
