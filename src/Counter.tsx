import {
  useRef,
  type HTMLProps,
  useReducer,
  useState,
  useCallback,
  type ChangeEventHandler,
} from 'react';
import { IoIosAdd, IoIosRemove } from 'react-icons/io';

import styles from './Counter.module.scss';
import { cx } from './utils';

export interface CounterProps extends HTMLProps<HTMLInputElement> {
  error?: boolean;
}

/**
 * <Counter />
 *
 * a11y: https://www.w3.org/TR/wai-aria-practices-1.1/#spinbutton
 */
export function Counter({
  id,
  name,
  value: _value,
  defaultValue: _defaultValue,
  onChange,
  min: _min = -Infinity,
  max: _max = Infinity,
  disabled,
  error,
  className,
  style,
  ...props
}: CounterProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [, forceUpdate] = useReducer((x: boolean) => !x, false);
  // eslint-disable-next-line react-compiler/react-compiler
  const value = +(inputRef.current?.value ?? 0);

  const defaultValue = _value == null ? (_defaultValue ?? 0) : undefined;

  const max = Number(_max ?? 0);
  const min = Number(_min ?? 0);

  const handleChange = (prevValue: number) => {
    const newValue = Math.max(min, Math.min(max, prevValue || 0));

    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    )?.set;

    nativeInputValueSetter?.call(inputRef.current, newValue);
    const inputEvent = new Event('change', { bubbles: true });
    inputRef.current?.dispatchEvent(inputEvent);
    forceUpdate();
  };

  const handleKeyDown = (e: any) => {
    const { key } = e;
    if (key === 'Home') {
      e.preventDefault();
      handleChange(min);
    } else if (key === 'End' && max < Infinity) {
      e.preventDefault();
      handleChange(max);
    } else if (key === 'ArrowUp') {
      e.preventDefault();
      handleChange(value + 1);
    } else if (key === 'ArrowDown') {
      e.preventDefault();
      handleChange(value - 1);
    }
  };

  return (
    <div
      className={cx(styles.root, className)}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max === Infinity ? undefined : max}
      tabIndex={-1}
      style={style}
      aria-invalid={!!error}
      aria-disabled={!!disabled}
    >
      <button
        type="button"
        onClick={() => {
          handleChange(value - 1);
          inputRef.current?.focus();
        }}
        className={cx(styles.button)}
        disabled={disabled || value <= min}
        aria-label="Decrease"
        tabIndex={-1}
      >
        <IoIosRemove />
      </button>
      <input
        ref={inputRef}
        id={id}
        role="spinbutton"
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        className={cx(styles.value, styles.numberInput)}
        name={name}
        min={min}
        max={max}
        value={_value}
        defaultValue={defaultValue}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        {...props}
      />
      <button
        type="button"
        onClick={() => {
          handleChange(value + 1);
          inputRef.current?.focus();
        }}
        className={styles.button}
        disabled={disabled || value >= max}
        aria-label="Increase"
        tabIndex={-1}
      >
        <IoIosAdd />
      </button>
    </div>
  );
}

export function useCounterState(
  initialValue = 0,
): Pick<CounterProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback<ChangeEventHandler<HTMLInputElement>>(
    (e) => setValue(+e.target.value),
    [],
  );
  return {
    value,
    onChange,
  };
}
