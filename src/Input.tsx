import styles from './Input.module.scss';

import {
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useCallback,
  useId,
  useRef,
  useState,
} from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import {
  cx,
  type ComponentWithAs,
  type PropsWithAs,
  toCssLength,
  useForkedRef,
  withAs,
} from './utils';

export interface InputProps {
  error?: ReactNode;
  hint?: ReactNode;
  label?: ReactNode;
  size?: string | number;
  multiline?: boolean;
  /** With `multiline`, grow with the text, starting at `rows`. */
  autoGrow?: boolean;
  /** When to start scrolling inside the field. Defaults to half the screen. */
  autoGrowMaxHeight?: CSSProperties['maxHeight'];
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
  inputClassName?: string;
  wrapperRef?: React.Ref<HTMLDivElement> | null | undefined;
}

/**
 * With `multiline`, Input renders a textarea, so it takes textarea props
 * like `rows`, and the ref and events are for a textarea.
 */
type MultilineInput = (
  props: PropsWithAs<InputProps & { multiline: true }, 'textarea'>,
) => ReactElement;

// The textarea signature is first. `ComponentProps<typeof Input>` reads the
// last one, so it stays the props of a single line input.
type InputWithMultiline = MultilineInput & ComponentWithAs<InputProps, 'input'>;

function fitText(field: HTMLTextAreaElement) {
  // Reserve the field's space during measurement. Otherwise WebKit and
  // Firefox can scroll a page or a panel up when it briefly gets shorter.
  const container = field.parentElement!;
  const { minHeight } = container.style;
  const { overflowY } = field.style;
  container.style.minHeight = `${container.offsetHeight}px`;
  try {
    // Start at rows so the field can shrink. A temporary scrollbar would
    // make the text wrap sooner than it will in the expanded field.
    field.style.height = 'auto';
    field.style.overflowY = 'hidden';
    const css = getComputedStyle(field);
    const padding = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
    const border = field.offsetHeight - field.clientHeight;
    // Keep the height in lines so a typography change resizes the field
    // and the observer can check its wrapping again, even at a fixed width.
    const lines = Math.round(
      (field.scrollHeight - padding) / parseFloat(css.lineHeight),
    );
    field.style.height = `calc(${lines} * var(--Input-row-height) + ${padding + border}px)`;
  } finally {
    field.style.overflowY = overflowY;
    container.style.minHeight = minHeight;
  }
}

function watchSize(field: HTMLTextAreaElement, controlled: boolean) {
  const resize = () => fitText(field);
  // For controlled fields measure the value React commits, since the
  // caller can change or reject the edit.
  if (!controlled) {
    field.addEventListener('input', resize);
  }
  let frame: number;
  const observer = new ResizeObserver(() => {
    // Write outside the observer to avoid a resize loop.
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(resize);
  });
  observer.observe(field);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    field.removeEventListener('input', resize);
    field.style.height = '';
  };
}

const InputBase = withAs<InputProps, 'input'>(function Input({
  as: Component = 'input',
  label,
  disabled,
  error,
  hint,
  size,
  multiline,
  autoGrow,
  autoGrowMaxHeight,
  startAdornment,
  endAdornment,
  id,
  style,
  className,
  inputClassName,
  ref,
  wrapperRef,
  ...props
}) {
  // Only a textarea has rows.
  const { rows } = props as { rows?: number };
  const InputComponent: any =
    Component === 'input' ? (multiline ? 'textarea' : 'input') : Component;

  const grow = !!autoGrow && InputComponent !== 'input';
  const measured = useRef<HTMLTextAreaElement>(null);
  const controlled = props.value != null;
  const watch = useCallback(
    (field: HTMLTextAreaElement | null) => {
      if (
        field?.nodeName !== 'TEXTAREA' ||
        getComputedStyle(field).getPropertyValue('field-sizing') === 'content'
      ) {
        return;
      }

      const stop = watchSize(field, controlled);
      measured.current = field;
      return () => {
        stop();
        measured.current = null;
      };
    },
    [controlled],
  );
  const fieldRef = useForkedRef<HTMLInputElement | HTMLTextAreaElement>(
    ref,
    watch,
  );
  useSafeLayoutEffect(() => {
    if (measured.current) {
      fitText(measured.current);
    }
  }, [grow, fieldRef, rows, props.value, props.defaultValue]);
  useFormReset(measured, fitText, grow && !controlled);

  const reactId = useId();
  const inputId = id || reactId;
  const invalid = error ? true : (props['aria-invalid'] ?? false);

  return (
    <div
      className={cx(styles.root, className)}
      style={{ maxWidth: size, ...style }}
      data-error={invalid === true || invalid === 'true'}
      data-disabled={!!disabled}
      id={id ? `${id}-container` : undefined}
      ref={wrapperRef}
    >
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}

      <div className={cx(styles.inputContainer)}>
        {startAdornment && (
          <div className={styles.startAdornment}>{startAdornment}</div>
        )}
        <InputComponent
          ref={grow ? fieldRef : ref}
          disabled={disabled}
          id={inputId}
          {...props}
          aria-describedby={cx(
            props['aria-describedby'],
            !!hint && `${inputId}_hint`,
            !!error && `${inputId}_error`,
          )}
          aria-invalid={invalid}
          className={cx(styles.input, grow && styles.autoGrow, inputClassName)}
          style={
            grow
              ? {
                  ['--Input-rows' as string]: rows,
                  ['--Input-max-height' as string]:
                    toCssLength(autoGrowMaxHeight),
                }
              : undefined
          }
        />
        {endAdornment && (
          <div className={styles.endAdornment}>{endAdornment}</div>
        )}
      </div>

      {error && (
        <TextErrorMessage id={`${inputId}_error`} role="alert">
          {error}
        </TextErrorMessage>
      )}
    </div>
  );
});

export const Input = InputBase as InputWithMultiline;

export function useInputState(initialValue: string) {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback(
    // Not only DOM events, so it works on NumberInput too.
    (e: { currentTarget: { value: string } }) =>
      setValue(e.currentTarget.value),
    [],
  );
  return {
    value,
    onChange,
  };
}
