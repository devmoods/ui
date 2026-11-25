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

interface Question {
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createNamedContext<Confirm | null>(
  'ConfirmContext',
  null,
);

/** Put it at the root of the app, so `useConfirm` works everywhere. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  // The question stays while the dialog closes, so its text does not vanish.
  const [question, setQuestion] = useState<Question | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [dialogId, setDialogId] = useState(0);
  const openQuestionRef = useRef<Question | null>(null);
  const isUnmountedRef = useRef(false);

  const close = useCallback((closed: Question, confirmed: boolean) => {
    // A question that was replaced can still be on screen, when React waits
    // with the new one. It must not answer the one the user has not seen.
    if (openQuestionRef.current === closed) {
      openQuestionRef.current = null;
      setOpen(false);
      closed.resolve(confirmed);
    }
  }, []);

  // Waits until React is done, as StrictMode mounts again at once. And when
  // an Activity shows again, the layout effects of the children run before
  // the one here, and can ask.
  const closeIfStillUnmounted = useCallback(() => {
    queueMicrotask(() => {
      if (isUnmountedRef.current && openQuestionRef.current) {
        close(openQuestionRef.current, false);
      }
    });
  }, [close]);

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise((resolve) => {
        // A Modal that opened after the last question made the closed dialog
        // inert, and can be above it. A new dialog is always on top. A
        // question that is still open already is, so there the new question
        // takes its place in the same dialog.
        if (openQuestionRef.current) {
          openQuestionRef.current.resolve(false);
        } else {
          setDialogId((id) => id + 1);
        }
        const nextQuestion = { options, resolve };
        openQuestionRef.current = nextQuestion;
        setQuestion(nextQuestion);
        setOpen(true);
        if (isUnmountedRef.current) {
          closeIfStillUnmounted();
        }
      }),
    [closeIfStillUnmounted],
  );

  useSafeLayoutEffect(() => {
    isUnmountedRef.current = false;
  }, []);

  // Not in the layout effect. Suspense cleans that up when it shows its
  // fallback, and the question must stay then.
  useEffect(
    () => () => {
      isUnmountedRef.current = true;
      closeIfStillUnmounted();
    },
    [closeIfStillUnmounted],
  );

  const { description, ...dialogProps } = question?.options ?? {};

  return (
    <ConfirmContext value={confirm}>
      {children}

      {question && (
        <Dialog
          key={dialogId}
          {...dialogProps}
          sheet={[true, false, false]}
          isOpen={isOpen}
          onCancel={() => close(question, false)}
          onConfirm={() => close(question, true)}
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
