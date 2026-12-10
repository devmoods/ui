import { useRef, useState, type ReactNode } from 'react';

import { Button } from './Button';
import { Stack } from './Layout';
import { Modal, type ModalProps } from './Modal';
import { useResponsiveValue } from './useResponsiveValue';
import { useText } from './useText';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  title?: ReactNode;
  children: ReactNode;
  onCancel?: () => void;
  /**
   * Called when the user confirms. When it returns a promise, the confirm
   * button shows as pending until the promise settles. The dialog can not
   * be cancelled then: Cancel is disabled, and Escape, a click outside and
   * a swipe do nothing. Handle errors inside it, for example by showing a
   * message.
   */
  onConfirm?: () => void | Promise<unknown>;
  /** Text on the confirm button. Say what happens, like "Delete customer". */
  confirmLabel?: ReactNode;
  /** Text on the cancel button. */
  cancelLabel?: ReactNode;
  isOpen: boolean;
  /**
   * Slide up from the bottom of the screen, with wide buttons that are easy
   * to reach. Responsive, so `[true, false, false]` is a sheet on phones and
   * centered from tablets up.
   */
  sheet?: ModalProps['sheet'];
}

export function Dialog({
  intent = 'none',
  title,
  isOpen,
  onCancel,
  onConfirm,
  confirmLabel,
  cancelLabel,
  children,
  sheet = false,
}: DialogProps) {
  const t = useText();
  const isSheet = useResponsiveValue(sheet);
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
      className={isSheet ? undefined : 'tx-fade-in'}
      sheet={sheet}
      isOpen={isOpen}
      // While onConfirm runs, the dialog can not be cancelled: Escape, a
      // click outside and a swipe do nothing, and Cancel is disabled.
      onDismiss={isPending ? undefined : onCancel}
      hideCloseButton
    >
      {children}

      <Stack
        horizontal
        spacing="s"
        marginTop="l"
        style={{ flexDirection: isSheet ? 'column-reverse' : 'row-reverse' }}
        justifyContent="flex-end"
      >
        <Button
          ref={cancelRef}
          variant="text"
          onClick={onCancel}
          disabled={isPending}
        >
          {cancelLabel === undefined ? t('dialog.cancel') : cancelLabel}
        </Button>
        <Button onClick={confirm} intent={intent} isPending={isPending}>
          {confirmLabel === undefined ? t('dialog.confirm') : confirmLabel}
        </Button>
      </Stack>
    </Modal>
  );
}
