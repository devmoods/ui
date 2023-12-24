import {
  type HTMLProps,
  forwardRef,
  useState,
  type ChangeEventHandler,
} from 'react';

import styles from './Slider.module.scss';
import { cx } from './utils';

export interface SliderProps extends HTMLProps<HTMLInputElement> {}

export const Slider = forwardRef<HTMLInputElement, SliderProps>(
  function Slider(props, ref) {
    return (
      <input
        ref={ref}
        type="range"
        {...props}
        className={cx(styles.root, props.className)}
      />
    );
  },
);

export function useSliderState(
  initialValue: number,
): Pick<SliderProps, 'onChange'> & { value: number } {
  const [value, setValue] = useState(initialValue);
  const onChange: ChangeEventHandler<HTMLInputElement> = (e) =>
    setValue(+e.currentTarget.value);

  return { value: Number(value), onChange };
}
