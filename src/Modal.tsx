import { Dialog } from '@headlessui/react';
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
  return (
    <Dialog
      initialFocus={initialFocusRef}
      open={isOpen}
      onClose={() => onDismiss?.()}
      className={styles.overlay}
    >
      <Dialog.Panel
        className={cx(styles.dialog, styles.withTitle, className)}
        style={{ ['--transition-opacity' as any]: 1, ...style }}
        aria-label={ariaLabel}
      >
        <div className={cx(styles.header, styles.withTitle)}>
          {title && (
            <Dialog.Title as="h1" className={styles.title}>
              {title}
            </Dialog.Title>
          )}
          {onDismiss && (
            <button className={styles.closeButton} onClick={onDismiss}>
              <IoIosClose />
            </button>
          )}
        </div>
        <div className={cx(styles.content, styles.withTitle)}>{children}</div>
      </Dialog.Panel>
    </Dialog>
  );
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
