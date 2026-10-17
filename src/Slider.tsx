import styles from './Slider.module.scss';

import { type HTMLProps, useState, type ChangeEventHandler } from 'react';

import { cx } from './utils';

export interface SliderProps extends HTMLProps<HTMLInputElement> {}

export function Slider(props: SliderProps) {
  const {
    value,
    defaultValue,
    min = 0,
    max = 100,
    style,
    onChange,
    ...rest
  } = props;

  // Without `value` the slider is uncontrolled. Its value is tracked here
  // too, so the colored track follows it. Like the native input, it starts
  // in the middle when there is no `defaultValue`.
  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(
    () => defaultValue ?? (Number(min) + Number(max)) / 2,
  );
  const currentValue = isControlled ? value : uncontrolledValue;

  // Calculate the percentage for the colored track
  const percentage =
    ((Number(currentValue) - Number(min)) / (Number(max) - Number(min))) * 100;

  return (
    <input
      type="range"
      {...rest}
      min={min}
      max={max}
      {...(isControlled ? { value } : { defaultValue: uncontrolledValue })}
      onChange={(e) => {
        if (!isControlled) {
          setUncontrolledValue(e.currentTarget.value);
        }
        onChange?.(e);
      }}
      style={{ ...style, '--value': `${percentage}%` } as React.CSSProperties}
      className={cx(styles.root, props.className)}
    />
  );
}

export function useSliderState(
  initialValue: number,
): Pick<SliderProps, 'onChange'> & { value: number } {
  const [value, setValue] = useState(initialValue);
  const onChange: ChangeEventHandler<HTMLInputElement> = (e) =>
    setValue(+e.currentTarget.value);

  return { value: Number(value), onChange };
}
