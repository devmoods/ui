import * as Dialog from '@radix-ui/react-dialog';
import * as React from 'react';
import { IoIosClose } from 'react-icons/io/index.js';

import styles from './Modal.module.scss';
import { cx } from './utils';

export interface ModalProps {
  children?: React.ReactNode;
  title?: React.ReactNode;
  isOpen?: boolean;
  onDismiss?: () => void;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  initialFocusRef?: React.RefObject<any>;
}

export function Modal({
  title,
  isOpen,
  onDismiss,
  initialFocusRef,
  ariaLabel,
  className,
  style,
  children
}: ModalProps) {
  React.useEffect(() => {
    if (isOpen) {
      initialFocusRef?.current?.focus();
    }
  }, [isOpen, initialFocusRef]);

  return (
    <Dialog.Root open={isOpen}>
      <Dialog.Trigger />
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay}>
          <Dialog.Content
            className={cx(styles.dialog, styles.withTitle, className)}
            onInteractOutside={onDismiss}
            onEscapeKeyDown={onDismiss}
            style={{ ['--transition-opacity' as any]: 1, ...style }}
            aria-label={ariaLabel}
          >
            <div className={cx(styles.header, styles.withTitle)}>
              {title && <h1 className={styles.title}>{title}</h1>}
              {onDismiss && (
                <button className={styles.closeButton} onClick={onDismiss}>
                  <IoIosClose />
                </button>
              )}
            </div>
            <div className={cx(styles.content, styles.withTitle)}>
              {children}
            </div>
            <AutoFocus isOpen={isOpen} focusRef={initialFocusRef} />
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface AutoFocusProps {
  isOpen: boolean | undefined;
  focusRef: React.RefObject<any> | undefined;
}

function AutoFocus({ isOpen, focusRef }: AutoFocusProps) {
  React.useEffect(() => {
    if (isOpen) {
      focusRef?.current?.focus();
    }
  }, [isOpen, focusRef]);
  return <></>;
}

export function useModalState(initialOpen = false) {
  const [open, setOpen] = React.useState(initialOpen);
  return [
    () => setOpen(prevOpen => !prevOpen),
    {
      isOpen: open,
      onDismiss: () => setOpen(false)
    }
  ] as const;
}
