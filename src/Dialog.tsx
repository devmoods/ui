import React, { useRef, ReactNode } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Stack } from './Layout';

type Props = {
  intent?: 'none' | 'danger';
  title?: string;
  children: ReactNode;
  onCancel?: () => void;
  onConfirm?: () => void;
};

export function Dialog({
  intent = 'none',
  title,
  onCancel,
  onConfirm,
  children
}: Props) {
  const cancelRef = useRef();
  return (
    <Modal initialFocusRef={cancelRef} title={title}>
      {children}

      <Stack horizontal spacing={8} style={{ marginTop: 24 }}>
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
