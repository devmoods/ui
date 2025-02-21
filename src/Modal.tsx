import styles from './Modal.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ReactNode,
  type CSSProperties,
  type RefObject,
  useState,
  useCallback,
} from 'react';
import { IoIosClose } from 'react-icons/io';

import { cx } from './utils';

export interface ModalProps {
  children?: ReactNode;
  title?: ReactNode;
  isOpen?: boolean;
  onDismiss?: () => void;
  className?: string;
  style?: CSSProperties;
  initialFocusRef?: RefObject<any>;
  hideOnInteractOutside?: boolean;
}

export function Modal({
  title,
  isOpen = true,
  onDismiss,
  initialFocusRef,
  className,
  style,
  children,
  hideOnInteractOutside: hideOnInteractOutsideProp,
}: ModalProps) {
  const hideOnInteractOutside = hideOnInteractOutsideProp ?? !!onDismiss;
  return (
    <Ariakit.Dialog
      initialFocus={initialFocusRef}
      open={isOpen}
      onClose={() => onDismiss?.()}
      backdrop={<div className={styles.backdrop} />}
      modal
      hideOnInteractOutside={hideOnInteractOutside}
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

const ModalFooter = ({ children }: { children: ReactNode }) => {
  return <footer className={styles.footer}>{children}</footer>;
};

Modal.Footer = ModalFooter;

export function useModalState(initialOpen = false) {
  const [open, setOpen] = useState(initialOpen);
  return [
    () => setOpen((prevOpen) => !prevOpen),
    {
      isOpen: open,
      onDismiss: () => setOpen(false),
    },
  ] as const;
}

export function useModal(initialValue: boolean = false) {
  const [isOpen, setIsOpen] = useState(initialValue);

  const open = useCallback(() => setIsOpen(true), []);
  const dismiss = useCallback(() => setIsOpen(false), []);

  return { isOpen, open, dismiss };
}
