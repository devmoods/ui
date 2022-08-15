import { DialogContent, DialogOverlay } from '@reach/dialog';
import * as React from 'react';
import { IoIosClose } from 'react-icons/io';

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
  initialFocusRef?: React.ComponentProps<
    typeof DialogOverlay
  >['initialFocusRef'];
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
    <DialogOverlay
      isOpen={isOpen}
      onDismiss={onDismiss}
      className={styles.overlay}
      initialFocusRef={initialFocusRef}
    >
      <DialogContent
        className={cx(styles.dialog, styles.withTitle, className)}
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
        <div className={cx(styles.content, styles.withTitle)}>{children}</div>
      </DialogContent>
    </DialogOverlay>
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
