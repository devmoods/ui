import * as Ariakit from '@ariakit/react';
import * as React from 'react';
import { IoIosClose } from 'react-icons/io/index.js';

import styles from './Modal.module.scss';
import { cx } from './utils';

export interface ModalProps {
  children?: React.ReactNode;
  title?: React.ReactNode;
  isOpen?: boolean;
  onDismiss?: () => void;
  className?: string;
  style?: React.CSSProperties;
  initialFocusRef?: React.RefObject<any>;
}

export function Modal({
  title,
  isOpen = true,
  onDismiss,
  initialFocusRef,
  className,
  style,
  children,
}: ModalProps) {
  return (
    <Ariakit.Dialog
      initialFocus={initialFocusRef}
      open={isOpen}
      onClose={() => onDismiss?.()}
      backdrop={<div className={styles.backdrop}></div>}
      modal
      hideOnInteractOutside={!!onDismiss}
      hideOnEscape={!!onDismiss}
      className={cx(styles.dialog, styles.withTitle, className)}
      style={{ ['--transition-opacity' as any]: 1, ...style }}
    >
      <header className={cx(styles.header, styles.withTitle)}>
        {title && (
          <Ariakit.DialogHeading className={styles.title}>
            {title}
          </Ariakit.DialogHeading>
        )}

        <Ariakit.DialogDismiss
          className={styles.closeButton}
          style={{ display: !onDismiss ? 'none' : undefined }}
        >
          <IoIosClose />
        </Ariakit.DialogDismiss>
      </header>
      <section className={cx(styles.content, styles.withTitle)}>
        {children}
      </section>
    </Ariakit.Dialog>
  );
}

export function useModalState(initialOpen = false) {
  const [open, setOpen] = React.useState(initialOpen);
  return [
    () => setOpen((prevOpen) => !prevOpen),
    {
      isOpen: open,
      onDismiss: () => setOpen(false),
    },
  ] as const;
}
