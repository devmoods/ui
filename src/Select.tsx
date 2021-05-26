import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { Label, TextErrorMessage } from './Form';
import styles from './Select.module.scss';
import { cx } from './utils';

export type SelectOption = [string, string];

export interface SelectProps
  extends Omit<
    React.HTMLProps<HTMLSelectElement>,
    'label' | 'size' | 'value' | 'onChange'
  > {
  options: SelectOption[];
  label?: React.ReactNode;
  error?: string;
  hint?: string;
  value?: string | null;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      style,
      className,
      options,
      error,
      hint,
      label,
      value,
      disabled,
      ...props
    },
    ref
  ) => {
    const optionElements = React.useMemo(() => {
      return (
        <>
          {options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </>
      );
    }, [options]);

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
            {optionElements}
          </select>

          <div className={styles.arrow}>
            <IoIosArrowDown />
          </div>
        </div>

        {error && <TextErrorMessage role="alert">{error}</TextErrorMessage>}
      </div>
    );
  }
);
