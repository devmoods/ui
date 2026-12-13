import styles from './Input.module.scss';

import {
  useId,
  type ReactElement,
  type ReactNode,
  useState,
  useCallback,
} from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import { cx, type ComponentWithAs, type PropsWithAs, withAs } from './utils';

export interface InputProps {
  error?: ReactNode;
  hint?: ReactNode;
  label?: ReactNode;
  size?: string | number;
  multiline?: boolean;
  /**
   * With `multiline`: grows with the text, from `rows` to half the screen.
   * In browsers without `field-sizing` it stays at `rows`.
   */
  autoGrow?: boolean;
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

const InputBase = withAs<InputProps, 'input'>(function Input({
  as: Component = 'input',
  label,
  disabled,
  error,
  hint,
  size,
  multiline,
  autoGrow,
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
          ref={ref}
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
            autoGrow && styles.autoGrow,
            inputClassName,
          )}
          style={autoGrow ? { ['--Input-rows' as string]: rows } : undefined}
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
