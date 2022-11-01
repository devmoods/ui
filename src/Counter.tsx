import * as React from 'react';
import { IoIosAdd, IoIosRemove } from 'react-icons/io/index.js';

import styles from './Counter.module.scss';
import { cx } from './utils';

export type CounterChangeEvent = (e: {
  target: { name?: string; value: number };
}) => void;

export type CounterChangeEventHandler = (e: CounterChangeEvent) => void;

export interface CounterProps {
  id?: string;
  name?: string;
  value: number;
  onChange: CounterChangeEvent;
  min?: number;
  max?: number;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * <Counter />
 *
 * a11y: https://www.w3.org/TR/wai-aria-practices-1.1/#spinbutton
 */
export function Counter({
  id,
  name,
  value,
  onChange,
  min = 0,
  max = Infinity,
  disabled,
  error,
  className,
  style
}: CounterProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleChange = (_value: number) => {
    const newValue = Math.max(min, Math.min(max, _value || 0));
    return onChange({
      target: {
        name,
        value: newValue
      }
    });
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
      className={cx(styles.root, error && styles.error, className)}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max === Infinity ? undefined : max}
      tabIndex={-1}
      style={style}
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
        min={min}
        max={max}
        value={value}
        onKeyDown={handleKeyDown}
        onChange={e => handleChange(parseInt(e.target.value, 10))}
        disabled={disabled}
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
  initialValue = 0
): Pick<CounterProps, 'value' | 'onChange'> {
  const [value, setValue] = React.useState(initialValue);
  const onChange = React.useCallback((e: any) => setValue(e.target.value), []);
  return {
    value,
    onChange
  };
}
