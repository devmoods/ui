import React, {
  createContext,
  useContext,
  useMemo,
  ReactNode,
  HTMLProps
} from 'react';
import cx from 'classnames';
import styles from './RadioGroup.module.css';

const RadioGroupContext = createContext<{
  selectedValue: string | null | undefined;
  onChange: (value: string) => void;
  name: string;
  disabled?: boolean;
}>({
  selectedValue: null,
  onChange: () => {},
  name: ''
});

export type RadioGroupChangeEvent = { target: { name: string; value: any } };

type Props = {
  as?: any;
  children: ReactNode;
  name: string;
  onChange: (e: RadioGroupChangeEvent) => void;
  onBlur?: any;
  error?: boolean;
  value?: string | null;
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
}: Props) {
  const contextValue = useMemo(
    () => ({
      name,
      selectedValue: value,
      disabled,
      onChange: (value: any) => {
        onChange({
          target: {
            name,
            value
          }
        });
      }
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
  value: string | null;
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
  const { name, selectedValue, onChange, disabled } = useContext(
    RadioGroupContext
  );

  const selected = selectedValue === value;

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
        onChange={() => onChange(value)}
        disabled={disabled}
      />

      {typeof children === 'function'
        ? (children as any)(selected)
        : children || <span className={styles.customInput} />}

      {label}
    </label>
  );
}

export function useRadio() {
  return useContext(RadioGroupContext);
}
