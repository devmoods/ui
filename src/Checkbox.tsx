import React, {
  HTMLProps,
  ChangeEventHandler,
  useState,
  useCallback,
  ReactNode,
  useContext
} from 'react';
import cx from 'classnames';
import styles from './Checkbox.module.css';
import { CheckboxGroupContext } from './CheckboxGroup';

export type CheckboxProps = {
  // @deprecated
  label?: ReactNode;
  error?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
} & Omit<HTMLProps<HTMLInputElement>, 'onChange' | 'label'>;

export function Checkbox({
  children,
  label,
  error,
  style,
  className,
  ...props
}: CheckboxProps) {
  const [name, checked, onChange, disabled] = useCheckboxGroupContext(props);

  return (
    <label
      className={cx(styles.root, props.disabled && styles.disabled, className)}
      style={style}
    >
      <input
        name={name}
        type="checkbox"
        {...props}
        checked={checked}
        onChange={onChange}
        aria-invalid={error ? 'true' : 'false'}
        className="dmk-visually-hidden"
        disabled={disabled}
      />
      <div
        className={cx(
          styles.checkbox,
          checked && styles.checked,
          props.disabled && styles.disabled,
          !!error && styles.error
        )}
      />
      {(label || children) && (
        <div className={styles.labelText}>
          {label}
          {children}
        </div>
      )}
    </label>
  );
}

function useCheckboxGroupContext(props: CheckboxProps) {
  const context = useContext(CheckboxGroupContext);
  if (context == null) {
    return [props.name, props.checked, props.onChange, props.disabled] as const;
  }

  return [
    context.name,
    context.isChecked((props.value as unknown) as string),
    context.onChange,
    context.disabled
  ] as const;
}

export function useCheckboxState(
  defaultChecked: boolean = false
): [boolean | undefined, CheckboxProps['onChange']] {
  const [checked, setChecked] = useState(defaultChecked);
  const onChange = useCallback(e => setChecked(e.target.checked), []);

  return [checked, onChange];
}
