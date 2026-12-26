import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useId,
  useRef,
} from 'react';
import { flushSync } from 'react-dom';

import { Dialog, type DialogProps } from './Dialog';
import {
  type Ask,
  DialogRequestProvider,
  useDialogRequest,
} from './DialogRequest';
import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { isEmptyNode } from './isEmptyNode';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { createNamedContext, useForkedRef } from './utils';

export interface PromptOptions extends Pick<
  DialogProps,
  'confirmLabel' | 'cancelLabel' | 'appearance'
> {
  /** What to type, like "Name of the branch". */
  title: ReactNode;
  /** A short text under the title. */
  description?: ReactNode;
  /**
   * A label over the field. Without it, the title is the name of the field
   * for screen readers.
   */
  label?: ReactNode;
  /** The text in the field from the start. It is selected. */
  defaultValue?: string;
  placeholder?: string;
  /**
   * Other props for the `Input`, like `type`, `inputMode`, `required`,
   * `maxLength`, `hint` or `autoCapitalize`. With a rule like `required`, the
   * user can not confirm a text that breaks it.
   */
  inputProps?: Omit<
    ComponentProps<typeof Input>,
    | 'as'
    | 'value'
    | 'defaultValue'
    | 'label'
    | 'placeholder'
    | 'multiline'
    | 'autoGrow'
    | 'autoGrowMaxHeight'
  >;
}

type Prompt = (options: PromptOptions) => Promise<string | null>;

interface Request extends PromptOptions {
  /** Where the field is when it shows, so the caller can focus it at once. */
  fieldRef: RefObject<HTMLInputElement | null>;
}

const PromptContext = createNamedContext<Ask<Request, string | null> | null>(
  'PromptContext',
  null,
);

/** Put it at the root of the app, so `usePrompt` works everywhere. */
export function PromptProvider({ children }: { children: ReactNode }) {
  return (
    <DialogRequestProvider
      context={PromptContext}
      cancelled={null}
      render={(request, isOpen, answer, revision) => (
        <PromptDialog
          {...request}
          isOpen={isOpen}
          answer={answer}
          revision={revision}
        />
      )}
    >
      {children}
    </DialogRequestProvider>
  );
}

interface PromptDialogProps extends Request {
  isOpen: boolean;
  answer: (text: string | null) => void;
  revision: number;
}

function PromptDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  appearance,
  isOpen,
  answer,
  revision,
  fieldRef,
  ...field
}: PromptDialogProps) {
  const titleId = useId();
  const confirm = () => {
    const input = fieldRef.current!;
    // Shows what is wrong in the browser's own bubble, like a form does.
    if (input.reportValidity()) {
      answer(input.value);
    }
  };

  return (
    <Dialog
      title={<span id={titleId}>{title}</span>}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      appearance={appearance}
      sheet={[true, false, false]}
      initialFocusRef={fieldRef}
      isOpen={isOpen}
      onCancel={() => answer(null)}
      onConfirm={confirm}
    >
      <PromptField
        // A new question starts with its own text.
        key={revision}
        {...field}
        titleId={titleId}
        fieldRef={fieldRef}
        isReplacement={revision > 0}
        confirm={confirm}
      />
    </Dialog>
  );
}

interface PromptFieldProps extends Pick<
  Request,
  'label' | 'defaultValue' | 'placeholder' | 'inputProps' | 'fieldRef'
> {
  titleId: string;
  isReplacement: boolean;
  confirm: () => void;
}

function PromptField({
  titleId,
  label,
  defaultValue,
  placeholder,
  inputProps,
  fieldRef,
  isReplacement,
  confirm,
}: PromptFieldProps) {
  const ref = useForkedRef(fieldRef, inputProps?.ref);
  const wasFocused = useRef(false);
  const isNamed =
    !isEmptyNode(label) ||
    inputProps?.['aria-label'] != null ||
    inputProps?.['aria-labelledby'] != null;

  // The dialog only moves focus when it opens, not when a new question takes
  // the place of the one before.
  useSafeLayoutEffect(() => {
    if (isReplacement) {
      fieldRef.current?.focus();
    }
  }, [isReplacement, fieldRef]);

  return (
    <Input
      // Not a <form>. A question from a native <dialog> can show inside a
      // form of the app, and must not be sent with it.
      form=""
      enterKeyHint="done"
      {...inputProps}
      {...(!isNamed && { 'aria-labelledby': titleId })}
      label={label}
      placeholder={placeholder}
      defaultValue={defaultValue}
      ref={ref}
      onFocus={(event) => {
        inputProps?.onFocus?.(event);
        if (!wasFocused.current) {
          wasFocused.current = true;
          event.currentTarget.select();
        }
      }}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        inputProps?.onKeyDown?.(event);
        if (
          event.key === 'Enter' &&
          // Still held down from the button that asked.
          !event.repeat &&
          !event.defaultPrevented &&
          !isComposingKey(event.nativeEvent)
        ) {
          event.preventDefault();
          confirm();
        }
      }}
    />
  );
}

/**
 * Asks for a text, in place of `window.prompt()`. Resolves to the text when
 * the user confirms, also an empty one, and to `null` when they cancel. It is
 * also `null` when a new question takes its place, or the provider unmounts.
 *
 * Call it directly in an event handler, before any `await`. iOS only opens
 * the keyboard when the field gets focus in the same tap.
 */
export function usePrompt(): Prompt {
  const request = useDialogRequest(PromptContext, 'Prompt');

  return useCallback(
    (options) => {
      const fieldRef: Request['fieldRef'] = { current: null };
      if (!isInTap()) {
        // The dialog moves focus to the field when it has opened.
        return request({ ...options, fieldRef });
      }

      let answer!: Promise<string | null>;
      flushSync(() => {
        answer = request({ ...options, fieldRef });
      });
      // The sheet is still below the screen. It must not scroll the page.
      fieldRef.current?.focus({ preventScroll: true });
      return answer;
    },
    [request],
  );
}

// Only a tap opens the keyboard on the screen. Not `navigator.userActivation`:
// it also counts for some seconds after a tap, so it is on in an effect too,
// where React can not render at once.
const isInTap = () =>
  ['click', 'pointerup', 'mouseup', 'touchend'].includes(
    // oxlint-disable-next-line typescript/no-deprecated
    window.event?.type ?? '',
  );
