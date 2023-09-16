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
      ...props
    },
    ref,
  ) => {
    const InputComponent: any =
      Component === 'input' ? (multiline ? 'textarea' : 'input') : Component;

    return (
      <div
        className={cx(styles.root)}
        style={{ maxWidth: size }}
        data-error={!!error}
        data-disabled={!!disabled}
      >
        {label && <Label htmlFor={props.id}>{label}</Label>}
        {hint && <HelperText id={`${props.id}_hint`}>{hint}</HelperText>}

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
            {...props}
            aria-describedby={cx(
              props['aria-describedby'],
              hint && `${props.id}_hint`,
              error && `${props.id}_error`,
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
          <TextErrorMessage id={`${props.id}_error`} role="alert">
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
