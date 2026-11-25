// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Dialog, type DialogProps } from './Dialog';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { createNamedContext } from './utils';

export interface ConfirmOptions extends Pick<
  DialogProps,
  'intent' | 'confirmLabel' | 'cancelLabel'
> {
  /** The question, like "Delete the project?" */
  title: ReactNode;
  /** What happens when the user confirms. */
  description?: ReactNode;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createNamedContext<Confirm | null>(
  'ConfirmContext',
  null,
);

/** Put it at the root of the app, so `useConfirm` works everywhere. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  // The options stay while the dialog closes, so its text does not vanish.
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [dialogId, setDialogId] = useState(0);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);
  const isUnmountedRef = useRef(false);

  const answer = useCallback((confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
  }, []);

  const confirm = useCallback<Confirm>(
    (nextOptions) =>
      new Promise((resolve) => {
        if (isUnmountedRef.current) {
          resolve(false);
          return;
        }
        // A Modal that opened after the last question made the closed dialog
        // inert, and can be above it. A new dialog is always on top. A
        // question that is still open already is, so there the new question
        // takes its place in the same dialog.
        if (resolveRef.current) {
          answer(false);
        } else {
          setDialogId((id) => id + 1);
        }
        resolveRef.current = resolve;
        setOptions(nextOptions);
        setOpen(true);
      }),
    [answer],
  );

  const close = useCallback(
    (confirmed: boolean) => {
      setOpen(false);
      answer(confirmed);
    },
    [answer],
  );

  // Runs before the effects of the children, so they can ask when StrictMode
  // or an Activity mounts again.
  useSafeLayoutEffect(() => {
    isUnmountedRef.current = false;
  }, []);

  // Not in the layout effect. Suspense cleans that up when it shows its
  // fallback, and the question must stay then.
  useEffect(
    () => () => {
      isUnmountedRef.current = true;
      // StrictMode mounts again at once. The question stays open then.
      queueMicrotask(() => {
        if (isUnmountedRef.current) {
          close(false);
        }
      });
    },
    [close],
  );

  const { description, ...dialogProps } = options ?? {};

  return (
    <ConfirmContext value={confirm}>
      {children}

      {options && (
        <Dialog
          key={dialogId}
          {...dialogProps}
          sheet={[true, false, false]}
          isOpen={isOpen}
          onCancel={() => close(false)}
          onConfirm={() => close(true)}
        >
          {description != null && (
            // Read out when the dialog opens, like the text of `confirm()`.
            <Ariakit.DialogDescription render={<div />}>
              {description}
            </Ariakit.DialogDescription>
          )}
        </Dialog>
      )}
    </ConfirmContext>
  );
}

/**
 * Asks the user to confirm, in place of `window.confirm()`. Resolves to
 * `true` when the user confirms, and `false` when they cancel. It is also
 * `false` when a new question takes its place, or the provider unmounts.
 */
export function useConfirm(): Confirm {
  const confirm = use(ConfirmContext);
  if (confirm == null) {
    throw new Error('useConfirm must be used inside <ConfirmProvider>');
  }
  return confirm;
}
