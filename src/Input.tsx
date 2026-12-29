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

// In browsers without field-sizing, let the text size a grid row shared
// with the textarea. Shrinking the live field to read scrollHeight can
// scroll the page and hide the caret, especially in Firefox.
function mirrorText(field: HTMLTextAreaElement, controlled: boolean) {
  const container = field.parentElement!;
  const mirror = field.ownerDocument.createElement('div');
  mirror.inert = true;
  mirror.setAttribute('aria-hidden', 'true');

  const syncText = () => {
    const text = field.value || field.placeholder;
    // A final newline needs content on the empty last line.
    mirror.textContent = text.endsWith('\n') ? `${text}\u200b` : text;
  };

  const syncStyle = () => {
    mirror.className = field.className;
    mirror.style.cssText = field.style.cssText;
    mirror.setAttribute('rows', String(field.rows));
    mirror.dir = field.dir;
    mirror.setAttribute('wrap', field.wrap);
    syncText();
  };
  syncStyle();
  container.classList.add(styles.measuring);
  field.after(mirror);

  // Keep an inline height, like one the app sets, on both grid items.
  const observer = new MutationObserver(syncStyle);
  observer.observe(field, {
    attributeFilter: ['class', 'style', 'rows', 'dir', 'wrap', 'placeholder'],
  });
  // Controlled fields follow the value React commits, since the caller
  // can change or reject the edit.
  if (!controlled) {
    field.addEventListener('input', syncText);
  }
  return {
    syncText,
    remove() {
      observer.disconnect();
      field.removeEventListener('input', syncText);
      mirror.remove();
      container.classList.remove(styles.measuring);
    },
  };
}

// `formValue` is only for NumberInput, which sends another text than it shows.
const InputBase = withAs<InputProps & { formValue?: ReactNode }, 'input'>(
  function Input({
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
    formValue,
    ...props
  }) {
    // Only a textarea has rows.
    const { rows } = props as { rows?: number };
    // oxlint-disable-next-line typescript/no-explicit-any -- an input, a textarea or the app's own component
    const InputComponent: any =
      Component === 'input' ? (multiline ? 'textarea' : 'input') : Component;

    const grow = !!autoGrow && InputComponent !== 'input';
    const measured = useRef<HTMLTextAreaElement>(null);
    const mirror = useRef<ReturnType<typeof mirrorText>>(null);
    const controlled = props.value != null;
    const watch = useCallback(
      (field: HTMLTextAreaElement | null) => {
        if (
          field?.nodeName !== 'TEXTAREA' ||
          getComputedStyle(field).getPropertyValue('field-sizing') === 'content'
        ) {
          return;
        }

        const copy = mirrorText(field, controlled);
        mirror.current = copy;
        measured.current = field;
        return () => {
          copy.remove();
          mirror.current = null;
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
      mirror.current?.syncText();
    }, [props.value, props.defaultValue]);
    useFormReset(
      measured,
      () => mirror.current?.syncText(),
      grow && !controlled,
    );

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
            className={cx(
              styles.input,
              grow && styles.autoGrow,
              inputClassName,
            )}
            style={
              grow
                ? {
                    ['--Input-rows' as string]: rows,
                    // CSS keywords such as none cannot be arguments to min().
                    minHeight:
                      typeof autoGrowMaxHeight === 'string' &&
                      /^[a-z-]+$/i.test(autoGrowMaxHeight.trim())
                        ? 'var(--Input-min-height)'
                        : undefined,
                    ['--Input-max-height' as string]:
                      toCssLength(autoGrowMaxHeight),
                  }
                : undefined
            }
          />
          {endAdornment && (
            <div className={styles.endAdornment}>{endAdornment}</div>
          )}
          {formValue}
        </div>

        {error && (
          <TextErrorMessage id={`${inputId}_error`} role="alert">
            {error}
          </TextErrorMessage>
        )}
      </div>
    );
  },
);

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
