import styles from './Select.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  type ChangeEventHandler,
  useCallback,
  useState,
  type ChangeEvent,
  useId,
} from 'react';
import { HiChevronUpDown } from 'react-icons/hi2';

import { Label, TextErrorMessage } from './Form';
import { cx } from './utils';

export interface SelectProps extends Omit<
  HTMLProps<HTMLSelectElement>,
  'label' | 'size' | 'value' | 'onChange'
> {
  label?: ReactNode;
  error?: ReactNode;
  hint?: ReactNode;
  value?: string | null;
  onChange?: ChangeEventHandler<HTMLSelectElement>;
  placeholder?: string;
}

export function Select({
  style,
  className,
  error,
  hint,
  label,
  value,
  disabled,
  children,
  placeholder,
  id,
  ref,
  ...props
}: SelectProps) {
  const reactId = useId();
  const inputId = id || reactId;

  return (
    <div
      className={cx(styles.root, className)}
      data-error={!!error}
      aria-disabled={!!disabled}
      style={style}
    >
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && (
        <div className={styles.hint} id={`${inputId}_hint`}>
          {hint}
        </div>
      )}
      <div className={cx(styles.selectContainer)}>
        <select
          id={inputId}
          ref={ref}
          {...props}
          disabled={disabled}
          value={value === null ? '' : value}
          className={cx(styles.select)}
          aria-invalid={error ? true : (props['aria-invalid'] ?? false)}
          aria-describedby={cx(
            props['aria-describedby'],
            !!hint && `${inputId}_hint`,
            !!error && `${inputId}_error`,
          )}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {children}
        </select>

        <div className={styles.arrow} aria-hidden role="presentation">
          <HiChevronUpDown />
        </div>
      </div>

      {error && (
        <TextErrorMessage role="alert" id={`${inputId}_error`}>
          {error}
        </TextErrorMessage>
      )}
    </div>
  );
}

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
