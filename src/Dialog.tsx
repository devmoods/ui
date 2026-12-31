import { use, useRef, useState, type ReactNode } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { DialogRevisionContext } from './dialogRevisionContext';
import { isEmptyNode } from './isEmptyNode';
import { isPromiseLike } from './isPromiseLike';
import { Stack } from './Layout';
import { Modal, type ModalProps } from './Modal';
import { useResponsiveValue } from './useResponsiveValue';
import { useText } from './useText';

export type DialogIntent = 'none' | 'danger';

export interface DialogProps {
  intent?: DialogIntent;
  /**
   * The heading, and the name screen readers say for the dialog. Without
   * it, pass `aria-label`, or `aria-labelledby` with the id of a heading in
   * the content.
   */
  title?: ReactNode;
  /** The name for screen readers, for a dialog without `title`. */
  'aria-label'?: string;
  /** The id of the element that names the dialog, when it has no `title`. */
  'aria-labelledby'?: string;
  /**
   * A short text under the title, like what happens when the user
   * confirms. Screen readers read it with the title when the dialog opens.
   */
  description?: ReactNode;
  children?: ReactNode;
  onCancel?: () => void;
  /**
   * Called when the user confirms. When it returns a promise, the confirm
   * button shows as pending until the promise settles. The dialog can not
   * be cancelled then: Cancel does nothing, and Escape, a click outside and
   * a swipe do nothing. When the promise rejects, the dialog shows an error,
   * and the user can try again or cancel. The error is not caught, so your
   * error reports get it.
   */
  onConfirm?: () => void | Promise<unknown>;
  /**
   * The text to show when `onConfirm` fails. It gets what was thrown, which
   * can be anything. Without it, or when it gives nothing, the text says in
   * general words that it failed.
   */
  formatError?: (error: unknown) => ReactNode;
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
  /** The look as a sheet, like `appearance` on `Modal`. */
  appearance?: ModalProps['appearance'];
  /** What gets focus when it opens, like a field. Default: Cancel. */
  initialFocusRef?: ModalProps['initialFocusRef'];
}

// What the last press on Confirm led to.
interface Work {
  isPending: boolean;
  message?: ReactNode;
}

export function Dialog({
  intent = 'none',
  title,
  description,
  isOpen,
  onCancel,
  onConfirm,
  formatError,
  confirmLabel,
  cancelLabel,
  children,
  sheet = false,
  appearance,
  initialFocusRef,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: DialogProps) {
  const t = useText();
  const isSheet = useResponsiveValue(sheet);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [work, setWork] = useState<Work | null>(null);
  const isPending = work?.isPending ?? false;

  // onConfirm can close the dialog before its promise settles. Opened again,
  // it asks a new question, and the old promise does not count. An error
  // stays while the dialog closes, so it does not change size.
  const revision = use(DialogRevisionContext);
  const [asked, setAsked] = useState({ isOpen, revision });
  if (isOpen !== asked.isOpen || revision !== asked.revision) {
    setAsked({ isOpen, revision });
    if (isOpen || isPending) {
      setWork(null);
    }
  }

  const confirm = () => {
    const started: Work = { isPending: true };

    const settle = (result: Work | null) =>
      setWork((current) => (current === started ? result : current));

    const fail = (error: unknown): never => {
      let message: ReactNode;
      try {
        message = formatError?.(error);
      } catch (bug) {
        // Reported on its own, so the error from onConfirm is too.
        void Promise.reject(bug);
      }
      settle({ isPending: false, message });

      // The app and its error reports get to know about it.
      throw error;
    };

    setWork(started);
    try {
      const result = onConfirm?.();
      if (isPromiseLike(result)) {
        void Promise.resolve(result).then(() => settle(null), fail);
      } else {
        settle(null);
      }
    } catch (error) {
      fail(error);
    }
  };

  return (
    <Modal
      initialFocusRef={initialFocusRef ?? cancelRef}
      title={title}
      description={description}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={isSheet ? undefined : 'tx-fade-in'}
      sheet={sheet}
      appearance={appearance}
      isOpen={isOpen}
      onDismiss={onCancel}
      // While onConfirm runs, the dialog can not be cancelled: Escape, a
      // click outside and Cancel do nothing, and a swipe springs back.
      dismissDisabled={isPending}
      hideCloseButton
    >
      {children}

      {work && !work.isPending && (
        <Alert intent="error" style={{ marginTop: 'var(--spacing-m)' }}>
          {isEmptyNode(work.message) ? t('dialog.failed') : work.message}
        </Alert>
      )}

      <Stack
        horizontal
        spacing="s"
        marginTop="l"
        style={{ flexDirection: isSheet ? 'column-reverse' : 'row-reverse' }}
        justifyContent="flex-end"
      >
        {/* Not disabled while pending, only aria-disabled. Focus can be on
            Cancel when Confirm is pressed, as Safari does not move focus to
            a clicked button, and a disabled button would drop it. */}
        <Button
          ref={cancelRef}
          variant="text"
          onClick={isPending ? undefined : onCancel}
          aria-disabled={isPending || undefined}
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
