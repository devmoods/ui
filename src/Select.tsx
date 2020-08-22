import cx from 'classnames';
import React, { HTMLProps, ReactNode, forwardRef } from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { Label, TextErrorMessage } from './Form';
import styles from './Select.module.css';

export type SelectOption = [string, string];

export interface SelectProps
  extends Omit<HTMLProps<HTMLSelectElement>, 'label' | 'size'> {
  options: SelectOption[];
  label?: ReactNode;
  error?: string;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ options, error, hint, label, ...props }, ref) => {
    return (
      <div className={cx(styles.root)}>
        {label && <Label htmlFor={props.id}>{label}</Label>}
        {hint && (
          <div className={styles.hint} id={`${props.id}_hint`}>
            {hint}
          </div>
        )}
        <div className={cx(styles.selectContainer, !!error && styles.error)}>
          <div className={styles.arrow}>
            <IoIosArrowDown />
          </div>
          <select
            ref={ref}
            {...props}
            className={cx(
              styles.select,
              props.className,
              !!error && styles.error
            )}
            aria-describedby={cx(
              props['aria-describedby'],
              hint && `${props.id}_hint`
            )}
          >
            {options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {error && <TextErrorMessage role="alert">{error}</TextErrorMessage>}
      </div>
    );
  }
);
