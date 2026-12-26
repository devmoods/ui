import styles from './Checkbox.module.scss';
import chipStyles from './Chip.module.scss';

import {
  type ChangeEventHandler,
  type HTMLProps,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ChangeEvent,
  use,
} from 'react';

import { CheckboxGroupContext } from './CheckboxGroup';
import { checkedChange } from './checkedChange';
import { useResetChecked } from './useFormReset';
import { cx, useForkedRef } from './utils';

export type CheckboxProps = {
  error?: boolean;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  /**
   * Some, but not all, of what the checkbox stands for is selected. Use it
   * with `checked`, for example on "Select all". Screen readers say it is
   * partly checked.
   */
  indeterminate?: boolean;
} & Omit<HTMLProps<HTMLInputElement>, 'onChange' | 'label'>;

export function Checkbox({
  children,
  error,
  style,
  className,
  indeterminate,
  ref: userRef,
  ...props
}: CheckboxProps) {
  const inputProps = useCheckboxGroupContext(props);
  const group = use(CheckboxGroupContext);
  const isChip = group?.variant === 'chips';
  // The option's own error wins over the group's.
  const ariaInvalid =
    props['aria-invalid'] === true || props['aria-invalid'] === 'true';
  const isInvalid = ariaInvalid ? true : (error ?? group?.error);

  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useForkedRef(userRef, inputRef);
  useResetChecked(inputRef, inputProps.checked);

  // There is no HTML attribute for this, and the browser turns it off on every
  // click, so it is set after every render. Without the prop the input is left
  // alone, as the app can set it with a ref.
  useEffect(() => {
    if (!indeterminate) {
      return;
    }
    const input = inputRef.current!;
    input.indeterminate = true;
    return () => {
      input.indeterminate = false;
    };
  });

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    checkedChange(e, inputProps.checked, inputProps.onChange);
    // The click may not lead to a new render.
    if (indeterminate) {
      e.currentTarget.indeterminate = true;
    }
  };

  return (
    <label
      data-disabled={inputProps.disabled}
      data-error={isInvalid}
      className={cx(isChip ? chipStyles.chip : styles.root, className)}
      style={style}
    >
      <input
        type="checkbox"
        {...props}
        className={cx('dmk-visually-hidden', styles.hiddenCheckbox)}
        aria-checked={indeterminate ? 'mixed' : inputProps.checked}
        aria-invalid={isInvalid ? 'true' : (props['aria-invalid'] ?? 'false')}
        data-indeterminate={indeterminate}
        {...inputProps}
        ref={ref}
        onChange={handleChange}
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
    // Only these, as the option spreads its other props itself.
    return {
      value: props.value,
      name: props.name,
      checked: props.checked,
      disabled: props.disabled,
      onChange: props.onChange,
    };
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked(props.value as unknown as string),
    // A single option can be disabled even when the group is not.
    disabled: context.disabled || props.disabled,
    // Call the option's own onChange too. It can call preventDefault() to
    // keep the group from changing.
    onChange: (e) => {
      props.onChange?.(e);
      if (!e.defaultPrevented) {
        context.onChange(e);
      }
    },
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
