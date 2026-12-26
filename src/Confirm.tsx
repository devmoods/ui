import { type ReactNode } from 'react';

import { Dialog, type DialogProps } from './Dialog';
import {
  type Ask,
  DialogRequestProvider,
  useDialogRequest,
} from './DialogRequest';
import { createNamedContext } from './utils';

export interface ConfirmOptions extends Pick<
  DialogProps,
  'intent' | 'confirmLabel' | 'cancelLabel' | 'appearance'
> {
  /** The question, like "Delete the project?" */
  title: ReactNode;
  /** What happens when the user confirms. */
  description?: ReactNode;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createNamedContext<Ask<ConfirmOptions, boolean> | null>(
  'ConfirmContext',
  null,
);

/** Put it at the root of the app, so `useConfirm` works everywhere. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  return (
    <DialogRequestProvider
      context={ConfirmContext}
      cancelled={false}
      // The description is read out when the dialog opens, like the text
      // of `confirm()`.
      render={(dialogProps, isOpen, answer) => (
        <Dialog
          {...dialogProps}
          sheet={[true, false, false]}
          isOpen={isOpen}
          onCancel={() => answer(false)}
          onConfirm={() => answer(true)}
        />
      )}
    >
      {children}
    </DialogRequestProvider>
  );
}

/**
 * Asks the user to confirm, in place of `window.confirm()`. Resolves to
 * `true` when the user confirms, and `false` when they cancel. It is also
 * `false` when a new question takes its place, or the provider unmounts.
 *
 * The question shows where it was asked from: on top of a native
 * `<dialog>` or `[popover]` with the button that was just pressed, or the
 * focus, in it, with the colors of the
 * `ThemeScope` around the component and the language of the page there.
 */
export function useConfirm(): Confirm {
  return useDialogRequest(ConfirmContext, 'Confirm');
}
