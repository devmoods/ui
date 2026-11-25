import styles from './Checkbox.module.scss';
import chipStyles from './Chip.module.scss';

import {
  type ChangeEventHandler,
  type HTMLProps,
  useState,
  useCallback,
  type ChangeEvent,
  use,
} from 'react';

import { CheckboxGroupContext } from './CheckboxGroup';
import { cx } from './utils';

export type CheckboxProps = {
  error?: boolean;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  /** Has no look of its own in chips, which are on or off. */
  indeterminate?: boolean;
} & Omit<HTMLProps<HTMLInputElement>, 'onChange' | 'label'>;

export function Checkbox({
  children,
  error,
  style,
  className,
  indeterminate,
  ...props
}: CheckboxProps) {
  const inputProps = useCheckboxGroupContext(props);
  const group = use(CheckboxGroupContext);
  const isChip = group?.variant === 'chips';
  // Chips show the error of the group. The option's own error wins.
  const isInvalid = error ?? (isChip ? group?.error : undefined);

  return (
    <label
      aria-disabled={inputProps.disabled}
      data-error={isInvalid}
      className={cx(isChip ? chipStyles.chip : styles.root, className)}
      style={style}
    >
      <input
        type="checkbox"
        {...props}
        className={cx('dmk-visually-hidden', styles.hiddenCheckbox)}
        aria-checked={inputProps.checked}
        aria-invalid={isInvalid ? 'true' : 'false'}
        data-indeterminate={indeterminate}
        {...inputProps}
      />
      {!isChip && <span className={styles.checkbox} />}
      <span className={isChip ? chipStyles.content : undefined}>
        {children}
      </span>
    </label>
  );
}

export function useCheckboxGroupContext(
  props: CheckboxProps,
): Pick<CheckboxProps, 'value' | 'name' | 'checked' | 'disabled' | 'onChange'> {
  const context = use(CheckboxGroupContext);
  if (context == null) {
    return props;
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked(props.value as unknown as string),
    // A single option can be disabled even when the group is not.
    disabled: context.disabled || props.disabled,
    onChange: context.onChange,
  };
}

export function useCheckboxState(
  defaultChecked: boolean = false,
): Pick<CheckboxProps, 'checked' | 'onChange'> {
  const [checked, setChecked] = useState(defaultChecked);
  const onChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setChecked(e.target.checked),
    [],
  );

  return { checked, onChange };
}
