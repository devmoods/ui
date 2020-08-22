import cx from 'classnames';
import React, { HTMLProps, ReactNode, forwardRef } from 'react';

import { HelperText, Label, TextErrorMessage } from './Form';
import styles from './Input.module.css';
import { forwardRefWithAs } from './utils';

export interface InputProps {
  error?: string;
  hint?: string;
  label?: ReactNode;
  size?: string | number;
  multiline?: boolean;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

export const Input = forwardRefWithAs<InputProps, 'input'>(
  (
    {
      as: Component = 'input',
      label,
      error,
      hint,
      size,
      multiline,
      startAdornment,
      endAdornment,
      ...props
    },
    ref
  ) => {
    const InputComponent: any =
      Component === 'input' ? (multiline ? 'textarea' : 'input') : Component;

    return (
      <div className={cx(styles.root)} style={{ maxWidth: size }}>
        {label && <Label htmlFor={props.id}>{label}</Label>}
        {hint && <HelperText id={`${props.id}_hint`}>{hint}</HelperText>}

        <div className={cx(styles.inputContainer, !!error && styles.error)}>
          {startAdornment && (
            <div className={styles.startAdornment}>{startAdornment}</div>
          )}
          <InputComponent
            ref={ref}
            {...props}
            aria-describedby={cx(
              props['aria-describedby'],
              hint && `${props.id}_hint`,
              error && `${props.id}_error`
            )}
            aria-invalid={!!error}
            className={cx(
              styles.input,
              !!error && styles.error,
              props.className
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
  }
);
