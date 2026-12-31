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
  'intent' | 'confirmLabel' | 'cancelLabel' | 'appearance' | 'formatError'
> {
  /** The question, like "Delete the project?" */
  title: ReactNode;
  /** What happens when the user confirms. */
  description?: ReactNode;
  /**
   * What to do when the user confirms, like a request that deletes. When it
   * returns a promise, the question stays open with the button pending until
   * the promise settles. When it fails, the question shows an error, and the
   * user can try again or cancel. The error is not caught, so your error
   * reports get it. The answer is `true` only when the work is done.
   */
  onConfirm?: DialogProps['onConfirm'];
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
      render={(
        { onConfirm, ...dialogProps },
        isOpen,
        answer,
        _revision,
        answerAfter,
      ) => (
        <Dialog
          {...dialogProps}
          sheet={[true, false, false]}
          isOpen={isOpen}
          onCancel={() => answer(false)}
          onConfirm={() => answerAfter(onConfirm, true)}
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
 * With `onConfirm`, the question stays open until the work is done. Then
 * `true` says that it was done. While it runs, no other question can take its
 * place: a new one gets `false` at once.
 *
 * The question shows where it was asked from: on top of a native
 * `<dialog>` or `[popover]` with the button that was just pressed, or the
 * focus, in it, with the colors of the
 * `ThemeScope` around the component and the language of the page there.
 */
export function useConfirm(): Confirm {
  return useDialogRequest(ConfirmContext, 'Confirm');
}
