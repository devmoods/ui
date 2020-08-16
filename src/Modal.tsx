import React, { ReactNode, ComponentProps, useState } from 'react';
import { DialogOverlay, DialogContent } from '@reach/dialog';
import { useNavigate, useMatch } from '@reach/router';
import { IoIosClose } from 'react-icons/io';
import styles from './Modal.module.css';
import { cx } from './utils';

export interface ModalProps {
  children?: ReactNode;
  title?: ReactNode;
  isOpen?: boolean;
  onDismiss?: () => void;
  initialFocusRef?: ComponentProps<typeof DialogOverlay>['initialFocusRef'];
}

export function Modal({
  title,
  isOpen,
  onDismiss,
  initialFocusRef,
  children
}: ModalProps) {
  return (
    <DialogOverlay
      isOpen={isOpen}
      onDismiss={onDismiss}
      className={styles.overlay}
      initialFocusRef={initialFocusRef}
    >
      <DialogContent className={cx(styles.dialog, styles.withTitle)}>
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

export function useModalRoute(path: string): [boolean, () => void, () => void] {
  const match = useMatch(path);
  const navigate = useNavigate();

  const open = () => navigate(path);
  const dismiss = () => navigate('./', { replace: true });

  return [!!match, open, dismiss];
}

export function useModalState(initialOpen = false) {
  const [open, setOpen] = useState(initialOpen);
  return [
    () => setOpen(open => !open),
    {
      isOpen: open,
      onDismiss: () => setOpen(false)
    }
  ] as const;
}
