import React, { ReactNode, ComponentProps } from 'react';
import { DialogOverlay, DialogContent } from '@reach/dialog';
import { useNavigate, useMatch } from '@reach/router';
import { IoIosClose } from 'react-icons/io';
import styles from './Modal.module.css';

type Props = {
  children?: ReactNode;
  title?: ReactNode;
  onDismiss?: () => void;
  initialFocusRef?: ComponentProps<typeof DialogOverlay>['initialFocusRef'];
};

export function Modal({ title, onDismiss, initialFocusRef, children }: Props) {
  return (
    <DialogOverlay
      onDismiss={onDismiss}
      className={styles.overlay}
      initialFocusRef={initialFocusRef}
    >
      <DialogContent className={styles.dialog}>
        <div className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          {onDismiss && (
            <button className={styles.closeButton} onClick={onDismiss}>
              <IoIosClose />
            </button>
          )}
        </div>
        <div className={styles.content}>{children}</div>
      </DialogContent>
    </DialogOverlay>
  );
}

export function useModalState(path: string): [boolean, () => void, () => void] {
  const match = useMatch(path);
  const navigate = useNavigate();

  const open = () => navigate(path);
  const dismiss = () => navigate('./', { replace: true });

  return [!!match, open, dismiss];
}
