import styles from './Counter.module.scss';

import {
  useRef,
  type HTMLProps,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { IoIosAdd, IoIosRemove } from 'react-icons/io';

import { cx } from './utils';

export interface CounterProps extends Omit<
  HTMLProps<HTMLInputElement>,
  'onChange'
> {
  onChange?: (event: CounterChangeEvent) => void;
  error?: boolean;
  decreaseIcon?: ReactNode;
  increaseIcon?: ReactNode;
}

type CounterValue = string | number;

type CounterChangeEventTarget = Omit<
  React.ChangeEvent<HTMLInputElement>['target'],
  'value'
> & {
  value: CounterValue;
};

interface CounterChangeEvent extends Omit<
  React.ChangeEvent<HTMLInputElement>,
  'target'
> {
  target: CounterChangeEventTarget;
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
  defaultValue,
  onChange,
  min: _min = -Infinity,
  max: _max = Infinity,
  step: _step = 1,
  disabled,
  error,
  className,
  style,
  onFocus,
  decreaseIcon,
  increaseIcon,
  ...props
}: CounterProps) {
  const isControlled = value !== undefined;
  const inputRef = useRef<HTMLInputElement>(null);

  const [inputValue, setInputValue] = useState(
    (isControlled ? value : defaultValue) ?? '',
  );

  if (isControlled && value !== inputValue) {
    setInputValue(value);
  }

  const max = Number(_max);
  const min = Number(_min);
  const step = Number(_step);

  const updateValue = (newValue: string | number) => {
    const clampedValue = clampValue(newValue, min, max);

    setInputValue(clampedValue);

    const event = new Event('change');
    const target = {
      writable: false,
      value: { name, value: clampedValue },
    };
    Object.defineProperty(event, 'target', target);
    Object.defineProperty(event, 'currentTarget', target);

    onChange?.(event as unknown as CounterChangeEvent);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const currentValue = Number(inputValue) || 0;
    if (e.key === 'Home') {
      e.preventDefault();
      updateValue(`${min}`);
    } else if (e.key === 'End' && max < Infinity) {
      e.preventDefault();
      updateValue(`${max}`);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updateValue(`${currentValue + step}`);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      updateValue(`${currentValue - step}`);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateValue(e.target.value);
  };

  const handleButtonClick = (offset: number) => () => {
    const currentValue = Number(inputValue) || 0;
    updateValue(currentValue + offset);

    if (!isTouchDevice()) {
      inputRef.current?.focus();
    }
  };

  return (
    <div
      className={cx(styles.root, className)}
      aria-valuenow={Number(value || 0)}
      aria-valuemin={min === -Infinity ? undefined : min}
      aria-valuemax={max === Infinity ? undefined : max}
      tabIndex={-1}
      style={style}
      aria-invalid={!!error}
      aria-disabled={!!disabled}
      id={id ? `${id}-container` : undefined}
    >
      <button
        type="button"
        onClick={handleButtonClick(-step)}
        className={cx(styles.button)}
        disabled={disabled || Number(inputValue || 0) <= min}
        aria-label="Decrease"
        tabIndex={-1}
      >
        {decreaseIcon ?? <IoIosRemove />}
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
        value={inputValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        onFocus={(e) => {
          inputRef.current?.select();
          onFocus?.(e);
        }}
        {...props}
      />
      <button
        type="button"
        onClick={handleButtonClick(step)}
        className={styles.button}
        disabled={disabled || Number(inputValue || 0) >= max}
        aria-label="Increase"
        tabIndex={-1}
      >
        {increaseIcon ?? <IoIosAdd />}
      </button>
    </div>
  );
}

export function useCounterState(
  initialValue: number | string = '',
): Pick<CounterProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);
  const onChange = useCallback(
    (e: CounterChangeEvent) => setValue(e.target.value),
    [],
  );
  return {
    value,
    onChange,
  };
}

function isTouchDevice() {
  try {
    document.createEvent('TouchEvent');
    return true;
  } catch {
    return false;
  }
}

function clampValue(
  value: string | number,
  min: number,
  max: number,
): string | number {
  const numberValue = typeof value === 'string' ? parseFloat(value) : value;
  if (value === '-') {
    return value;
  }
  if (isNaN(numberValue)) {
    return '';
  }
  return Math.max(min, Math.min(max, numberValue));
}
