import React, {
  createContext,
  useContext,
  useMemo,
  ReactNode,
  HTMLProps,
  ChangeEventHandler,
  useState,
  ChangeEvent,
  useCallback
} from 'react';
import cx from 'classnames';
import styles from './RadioGroup.module.css';

type RadioValue = HTMLProps<HTMLInputElement>['value'];

const RadioGroupContext = createContext<{
  onChange: ChangeEventHandler<HTMLInputElement>;
  isChecked: (value: RadioValue) => boolean;
  name: string;
  disabled?: boolean;
} | null>(null);

export type RadioGroupProps = {
  as?: any;
  children: ReactNode;
  name: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur?: any;
  error?: boolean;
  value?: RadioValue;
} & Omit<HTMLProps<HTMLDivElement>, 'onChange' | 'value'>;

export function RadioGroup({
  as: Component = 'div',
  name,
  value,
  onChange,
  disabled,
  children,
  error,
  ...rest
}: RadioGroupProps) {
  const contextValue = useMemo(
    () => ({
      name,
      disabled,
      isChecked: (radioValue: RadioValue) => value === radioValue,
      onChange
    }),
    [name, value, onChange, disabled]
  );

  return (
    <RadioGroupContext.Provider value={contextValue}>
      <Component
        role="radiogroup"
        {...rest}
        className={cx(rest.className, styles.radioGroup, error && styles.error)}
      >
        {children}
      </Component>
    </RadioGroupContext.Provider>
  );
}

export type RadioProps = {
  label?: ReactNode;
  labelClassName?: string;
  labelSelectedClassName?: string;
  inputClassName?: string;
  children?: ((selected: boolean) => ReactNode) | ReactNode;
} & HTMLProps<HTMLInputElement>;

export function Radio({
  label,
  value,
  labelClassName,
  labelSelectedClassName,
  inputClassName,
  children,
  ...rest
}: RadioProps) {
  const { name, isChecked, onChange, disabled } = useRadioGroupContext();

  const selected = isChecked(value);

  return (
    <label
      className={cx(
        styles.label,
        labelClassName,
        selected && styles.labelSelected,
        selected && labelSelectedClassName,
        disabled && styles.disabled
      )}
    >
      <input
        {...rest}
        className={cx(styles.input, inputClassName)}
        value={value}
        aria-checked={selected}
        checked={selected}
        type="radio"
        name={name}
        onChange={onChange}
        disabled={disabled}
      />

      {typeof children === 'function'
        ? (children as any)(selected)
        : children || <span className={styles.customInput} />}

      {label}
    </label>
  );
}

export function useRadioGroupContext() {
  const context = useContext(RadioGroupContext);
  if (context == null) {
    throw new Error('<Radio /> must be used inside a <RadioGroup />');
  }
  return context;
}

export function useRadioGroupState(
  initialValue?: string
): Pick<RadioGroupProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);

  const onChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
    []
  );

  return {
    value,
    onChange
  };
}
