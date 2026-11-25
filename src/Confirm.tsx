// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type ReactNode, use, useCallback, useRef, useState } from 'react';

import { Dialog, type DialogProps } from './Dialog';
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
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const answer = useCallback((confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
  }, []);

  const confirm = useCallback<Confirm>(
    (nextOptions) =>
      new Promise((resolve) => {
        // A new question takes the place of one that is still open.
        answer(false);
        resolveRef.current = resolve;
        setOptions(nextOptions);
        setOpen(true);
      }),
    [answer],
  );

  const close = (confirmed: boolean) => {
    setOpen(false);
    answer(confirmed);
  };

  const { description, ...dialogProps } = options ?? {};

  return (
    <ConfirmContext value={confirm}>
      {children}

      {options && (
        <Dialog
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
 * `true` when the user confirms, and `false` when they cancel.
 */
export function useConfirm(): Confirm {
  const confirm = use(ConfirmContext);
  if (confirm == null) {
    throw new Error('useConfirm must be used inside <ConfirmProvider>');
  }
  return confirm;
}
