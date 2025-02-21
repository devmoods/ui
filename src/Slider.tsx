import styles from './Slider.module.scss';

import { type HTMLProps, useState, type ChangeEventHandler } from 'react';

import { cx } from './utils';

export interface SliderProps extends HTMLProps<HTMLInputElement> {}

export function Slider(props: SliderProps) {
  const { value = 0, min = 0, max = 100, style, ...rest } = props;

  // Calculate the percentage for the colored track
  const percentage =
    ((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100;

  return (
    <input
      type="range"
      {...rest}
      min={min}
      max={max}
      value={value}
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
