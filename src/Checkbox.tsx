import React, {
  HTMLProps,
  ChangeEventHandler,
  useState,
  useCallback
} from 'react';
import cx from 'classnames';
import styles from './Checkbox.module.css';

type Props = {
  error?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
} & Omit<HTMLProps<HTMLInputElement>, 'onChange'>;

export function Checkbox({ label, error, ...props }: Props) {
  return (
    <label className={cx(styles.root, props.disabled && styles.disabled)}>
      <input
        type="checkbox"
        {...props}
        aria-invalid={error ? 'true' : 'false'}
        className={styles.input}
      />
      <div
        className={cx(
          styles.checkbox,
          props.checked && styles.checked,
          props.disabled && styles.disabled,
          !!error && styles.error
        )}
      />
      <div className={styles.labelText}>{label}</div>
    </label>
  );
}

export function useCheckbox(
  defaultValue?: boolean
): [boolean | undefined, Props['onChange']] {
  const [value, setValue] = useState(defaultValue);
  const onChange = useCallback(e => setValue(e.target.checked), []);

  return [value, onChange];
}
