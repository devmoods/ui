import {
  type HTMLProps,
  type ReactNode,
  type ChangeEventHandler,
  forwardRef,
  useCallback,
  useState,
  type ChangeEvent,
} from 'react';
import { HiChevronUpDown } from 'react-icons/hi2/index.js';

import { Label, TextErrorMessage } from './Form';
import styles from './Select.module.scss';
import { cx } from './utils';

export interface SelectProps
  extends Omit<
    HTMLProps<HTMLSelectElement>,
    'label' | 'size' | 'value' | 'onChange'
  > {
  label?: ReactNode;
  error?: string;
  hint?: string;
  value?: string | null;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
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
    ref,
  ) {
    return (
      <div
        className={cx(styles.root, className)}
        data-error={!!error}
        aria-disabled={!!disabled}
        style={style}
      >
        {label && <Label htmlFor={props.id}>{label}</Label>}
        {hint && (
          <div className={styles.hint} id={`${props.id}_hint`}>
            {hint}
          </div>
        )}
        <div className={cx(styles.selectContainer)}>
          <select
            ref={ref}
            {...props}
            disabled={disabled}
            value={value === null ? '' : value}
            className={cx(styles.select)}
            aria-invalid={!!error}
            aria-describedby={cx(
              props['aria-describedby'],
              hint && `${props.id}_hint`,
            )}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {children}
          </select>

          <div className={styles.arrow} aria-hidden role="presentation">
            <HiChevronUpDown />
          </div>
        </div>

        {error && <TextErrorMessage role="alert">{error}</TextErrorMessage>}
      </div>
    );
  },
);

export function useSelectState(initialValue: string) {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => setValue(e.currentTarget.value),
    [],
  );
  return {
    value,
    onChange,
  };
}
