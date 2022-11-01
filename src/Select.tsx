import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io/index.js';

import { Label, TextErrorMessage } from './Form';
import styles from './Select.module.scss';
import { cx } from './utils';

export interface SelectProps
  extends Omit<
    React.HTMLProps<HTMLSelectElement>,
    'label' | 'size' | 'value' | 'onChange'
  > {
  label?: React.ReactNode;
  error?: string;
  hint?: string;
  value?: string | null;
  options?: [string, string];
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      style,
      className,
      error,
      hint,
      label,
      value,
      disabled,
      children,
      placeholder,
      ...props
    },
    ref
  ) {
    return (
      <div
        className={cx(styles.root, className)}
        data-error={!!error}
        data-disabled={!!disabled}
        style={style}
      >
        {label && <Label htmlFor={props.id}>{label}</Label>}
        {hint && (
          <div className={styles.hint} id={`${props.id}_hint`}>
            {hint}
          </div>
        )}
        <div className={cx(styles.selectContainer, !!error && styles.error)}>
          <select
            ref={ref}
            {...props}
            disabled={disabled}
            value={value === null ? '' : value}
            className={cx(styles.select, !!error && styles.error)}
            aria-invalid={!!error}
            aria-describedby={cx(
              props['aria-describedby'],
              hint && `${props.id}_hint`
            )}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {children}
          </select>

          <div className={styles.arrow} aria-hidden role="presentation">
            <IoIosArrowDown />
          </div>
        </div>

        {error && <TextErrorMessage role="alert">{error}</TextErrorMessage>}
      </div>
    );
  }
);
