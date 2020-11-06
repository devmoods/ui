import * as React from 'react';

import styles from './Checkbox.module.scss';
import { CheckboxGroupContext } from './CheckboxGroup';
import { cx } from './utils';

export type CheckboxProps = {
  error?: boolean;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
} & Omit<React.HTMLProps<HTMLInputElement>, 'onChange' | 'label'>;

export function Checkbox({
  children,
  error,
  style,
  className,
  ...props
}: CheckboxProps) {
  const inputProps = useCheckboxGroupContext(props);

  return (
    <label
      className={cx(
        styles.root,
        inputProps.disabled && styles.disabled,
        error && styles.error,
        className
      )}
      style={style}
    >
      <input
        name={name}
        type="checkbox"
        {...props}
        aria-invalid={error ? 'true' : 'false'}
        className={cx('dmk-visually-hidden', styles.hiddenCheckbox)}
        {...inputProps}
      />
      <span className={styles.checkbox} />
      <span>{children}</span>
    </label>
  );
}

function useCheckboxGroupContext(
  props: CheckboxProps
): Pick<CheckboxProps, 'value' | 'name' | 'checked' | 'disabled' | 'onChange'> {
  const context = React.useContext(CheckboxGroupContext);
  if (context == null) {
    return props;
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked((props.value as unknown) as string),
    disabled: context.disabled,
    onChange: context.onChange
  };
}

export function useCheckboxState(
  defaultChecked: boolean = false
): [boolean | undefined, CheckboxProps['onChange']] {
  const [checked, setChecked] = React.useState(defaultChecked);
  const onChange = React.useCallback(e => setChecked(e.target.checked), []);

  return [checked, onChange];
}
