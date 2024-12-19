import styles from './Slider.module.scss';

import { type HTMLProps, useState, type ChangeEventHandler } from 'react';

import { cx } from './utils';

export interface SliderProps extends HTMLProps<HTMLInputElement> {}

export function Slider(props: SliderProps) {
  return (
    <input
      type="range"
      {...props}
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
