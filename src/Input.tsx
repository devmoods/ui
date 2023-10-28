import * as React from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import styles from './Input.module.scss';
import { cx } from './utils';
import { forwardRefWithAs } from './utils';

export interface InputProps {
  error?: string;
  hint?: string;
  label?: React.ReactNode;
  size?: string | number;
  multiline?: boolean;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
}

export const Input = forwardRefWithAs<InputProps, 'input'>(
  (
    {
      as: Component = 'input',
      label,
      disabled,
      error,
      hint,
      size,
      multiline,
      startAdornment,
      endAdornment,
      id,
      ...props
    },
    ref,
  ) => {
    const InputComponent: any =
      Component === 'input' ? (multiline ? 'textarea' : 'input') : Component;

    const reactId = React.useId();
    const inputId = id || reactId;

    return (
      <div
        className={cx(styles.root)}
        style={{ maxWidth: size }}
        data-error={!!error}
        data-disabled={!!disabled}
      >
        {label && <Label htmlFor={inputId}>{label}</Label>}
        {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}

        <div
          className={cx(
            styles.inputContainer,
            !!error && styles.error,
            !!disabled && styles.disabled,
          )}
        >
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
              hint && `${inputId}_hint`,
              error && `${inputId}_error`,
            )}
            aria-invalid={!!error}
            className={cx(
              styles.input,
              !!error && styles.error,
              props.className,
            )}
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
  },
);

export function useInputState(initialValue: string) {
  const [value, setValue] = React.useState(initialValue);
  const onChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.currentTarget.value),
    [],
  );
  return {
    value,
    onChange,
  };
}
