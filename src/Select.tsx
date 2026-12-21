import styles from './Select.module.scss';

import {
  type HTMLProps,
  type ReactNode,
  type ChangeEventHandler,
  useCallback,
  useState,
  type ChangeEvent,
  useId,
  useRef,
} from 'react';
import { HiChevronUpDown } from 'react-icons/hi2';

import { HelperText, Label, TextErrorMessage } from './Form';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, useForkedRef } from './utils';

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
  const selectRef = useRef<HTMLSelectElement>(null);
  const forkedRef = useForkedRef(ref, selectRef);

  // A form reset selects the options that are selected by default. React
  // does not set them for `value`, so a reset showed and sent the first
  // option while the app still had its value. Run after every render, as
  // the options are children.
  useSafeLayoutEffect(() => {
    if (value === undefined) {
      return;
    }
    const current = value ?? '';

    for (const option of selectRef.current!.options) {
      const selected = option.value === current;
      if (option.defaultSelected !== selected) {
        option.defaultSelected = selected;
      }
    }
  });

  return (
    <div
      className={cx(styles.root, className)}
      data-error={!!error}
      data-disabled={!!disabled}
      style={style}
    >
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && <HelperText id={`${inputId}_hint`}>{hint}</HelperText>}
      <div className={cx(styles.selectContainer)}>
        <select
          id={inputId}
          ref={forkedRef}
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
