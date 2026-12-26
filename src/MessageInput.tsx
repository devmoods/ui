import styles from './MessageInput.module.scss';

import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { IoMdArrowUp } from 'react-icons/io';

import { CircularProgress } from './CircularProgress';
import { HelperText, Label, TextErrorMessage } from './Form';
import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { isEmptyNode } from './isEmptyNode';
import { isPromiseLike } from './isPromiseLike';
import { isDisabledField } from './useDisabledField';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

export interface MessageInputProps extends Omit<
  ComponentPropsWithRef<'textarea'>,
  'children' | 'defaultValue' | 'onSubmit' | 'value'
> {
  /** The text, for an app that keeps it. Empty it when the text is sent. */
  value?: string;
  /** The first text of a field that keeps its own text. */
  defaultValue?: string;
  /**
   * Called with the text as it was typed, from the send button and from
   * Enter. When it returns a promise, the button waits for it. A field that
   * keeps its own text is then emptied, but not when the promise fails.
   */
  onSubmit: (value: string) => unknown;
  /** Shows a spinner in the send button. The user can still type. */
  isPending?: boolean;
  /**
   * Whether there is something to send. Default: when there is text. Set it
   * to `true` for a picture without text, or to `false` while one uploads.
   */
  canSubmit?: boolean;
  /** Buttons before the field, like one for pictures. */
  start?: ReactNode;
  /**
   * How tall the field grows before the text scrolls. Default: `140px`, or
   * less on a low screen.
   */
  maxHeight?: CSSProperties['maxHeight'];
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
}

const hasContent = (text: string) => text.trim() !== '';

/**
 * The field where the user writes a message, with a round send button in it.
 * Enter sends, and Shift+Enter gives a new line.
 */
export function MessageInput({
  value,
  onSubmit,
  isPending = false,
  canSubmit,
  start,
  maxHeight = 'min(140px, 23dvh)',
  label,
  hint,
  error,
  id,
  disabled,
  readOnly,
  className,
  style,
  onChange,
  onKeyDown,
  ref,
  ...props
}: MessageInputProps) {
  const t = useText();
  const reactId = useId();
  const inputId = id || reactId;
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const forkedRef = useForkedRef(ref, fieldRef);
  const [isSending, setSending] = useState(false);

  // `null` from JavaScript is no value, like in Input.
  const isControlled = value != null;
  const [hasText, setHasText] = useState(() =>
    hasContent(props.defaultValue ?? ''),
  );
  // Text typed while the page loaded, before React was there.
  useSafeLayoutEffect(() => {
    setHasText(hasContent(fieldRef.current!.value));
  }, []);
  useFormReset(
    fieldRef,
    (field) => setHasText(hasContent(field.value)),
    !isControlled,
  );

  const pending = isPending || isSending;
  const canSend =
    (canSubmit ?? (isControlled ? hasContent(value) : hasText)) &&
    !pending &&
    !readOnly;

  // Only the text that was sent. The user can have written more.
  const clear = (sent: string) => {
    const field = fieldRef.current;
    if (isControlled || !field || !sent || field.value !== sent) {
      return;
    }

    // Like when the user empties it, so `onChange` is called too.
    Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(field),
      'value',
    )?.set?.call(field, '');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const submit = () => {
    const field = fieldRef.current;
    if (!canSend || !field || isDisabledField(field)) {
      return;
    }

    const text = field.value;
    const result = onSubmit(text);
    if (!isPromiseLike(result)) {
      clear(text);
      return;
    }

    setSending(true);
    void Promise.resolve(result).then(
      () => {
        setSending(false);
        clear(text);
      },
      (reason: unknown) => {
        setSending(false);
        // The app and its error reports get to know about it.
        throw reason;
      },
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event);
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.defaultPrevented ||
      isComposingKey(event.nativeEvent)
    ) {
      return;
    }

    event.preventDefault();
    // A key that is held down sends once.
    if (!event.repeat) {
      submit();
    }
  };

  // A press on a button takes focus from the field, and that closes the
  // keyboard on a phone. The click still comes.
  const keepKeyboard = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    const field = fieldRef.current;
    if (
      field?.matches(':focus') &&
      // Not in a menu, which React also sends here.
      event.currentTarget.contains(target) &&
      target.closest('button, label, [role="button"]')
    ) {
      event.preventDefault();
    }
  };

  return (
    <div className={cx(styles.root, className)} style={style}>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}

      {/* oxlint-disable-next-line jsx_a11y/no-static-element-interactions */}
      <div className={styles.row} onMouseDown={keepKeyboard}>
        {!isEmptyNode(start) && <div className={styles.start}>{start}</div>}

        <div className={styles.box}>
          <Input
            rows={1}
            enterKeyHint="send"
            {...props}
            multiline
            autoGrow
            autoGrowMaxHeight={maxHeight}
            ref={forkedRef}
            id={inputId}
            className={styles.field}
            inputClassName={styles.text}
            disabled={disabled}
            readOnly={readOnly}
            value={isControlled ? value : undefined}
            aria-describedby={cx(
              props['aria-describedby'],
              !!hint && `${inputId}_hint`,
              !!error && `${inputId}_error`,
            )}
            aria-invalid={error ? true : props['aria-invalid']}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => {
              setHasText(hasContent(event.currentTarget.value));
              onChange?.(event);
            }}
            onKeyDown={handleKeyDown}
          />
          {/* Only aria-disabled when there is nothing to send. A disabled
            button would lose focus when the text is sent. */}
          <button
            type="button"
            className={styles.send}
            aria-label={t('messageInput.send')}
            disabled={disabled}
            aria-disabled={!canSend || undefined}
            data-state={pending ? 'pending' : undefined}
            onClick={submit}
          >
            {pending ? (
              <CircularProgress size={20} thickness={2} aria-hidden />
            ) : (
              <IoMdArrowUp aria-hidden />
            )}
          </button>
        </div>
      </div>

      {error && (
        <TextErrorMessage id={`${inputId}_error`} role="alert">
          {error}
        </TextErrorMessage>
      )}
    </div>
  );
}
