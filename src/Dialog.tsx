import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from './Button';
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
  description,
  isOpen,
  onCancel,
  onConfirm,
  confirmLabel,
  cancelLabel,
  children,
  sheet = false,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: DialogProps) {
  const t = useText();
  const isSheet = useResponsiveValue(sheet);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [isPending, setPending] = useState(false);

  const confirm = () => {
    const result = onConfirm?.();
    if (isPromiseLike(result)) {
      setPending(true);
      const done = () => setPending(false);
      Promise.resolve(result).then(done, done);
    }
  };

  // Without onDismiss the Modal leaves Escape alone, and its default closes
  // a native <dialog> the Dialog is in. A popup in the Dialog that closes on
  // Escape prevents the default itself, so this listener on the window
  // comes after it.
  useEffect(() => {
    if (!isPending || !isOpen) {
      return;
    }
    // The window of the dialog, which can be an iframe. The fallback is for
    // a Modal that has not found its place yet.
    /* c8 ignore next */
    const win = cancelRef.current?.ownerDocument.defaultView ?? window;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
      }
    };
    win.addEventListener('keydown', onKeyDown);
    return () => win.removeEventListener('keydown', onKeyDown);
  }, [isPending, isOpen]);

  return (
    <Modal
      initialFocusRef={cancelRef}
      title={title}
      description={description}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={isSheet ? undefined : 'tx-fade-in'}
      sheet={sheet}
      isOpen={isOpen}
      // While onConfirm runs, the dialog can not be cancelled: Escape, a
      // click outside, a swipe and Cancel do nothing.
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
