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
  const [checked, onChange] = useCheckboxGroup(props);

  return (
    <label
      className={cx(styles.root, props.disabled && styles.disabled, className)}
      style={style}
    >
      <input
        type="checkbox"
        {...props}
        checked={checked}
        onChange={onChange}
        aria-invalid={error ? 'true' : 'false'}
        className={styles.input}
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

function useCheckboxGroup(props: CheckboxProps) {
  const context = useContext(CheckboxGroupContext);
  if (context == null) {
    return [props.checked, props.onChange] as const;
  }

  return [
    context.isChecked((props.value as unknown) as string),
    context.onChange
  ] as const;
}

export function useCheckboxState(
  defaultChecked?: boolean
): [boolean | undefined, CheckboxProps['onChange']] {
  const [checked, setChecked] = useState(defaultChecked);
  const onChange = useCallback(e => setChecked(e.target.checked), []);

  return [checked, onChange];
}
