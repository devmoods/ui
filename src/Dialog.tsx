import React, { ReactNode, useRef } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { Modal } from './Modal';
import { useTokens } from './theme';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  title?: ReactNode;
  children: ReactNode;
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
  const cancelRef = useRef();
  const tokens = useTokens();

  return (
    <Modal initialFocusRef={cancelRef} title={title}>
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
