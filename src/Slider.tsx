import * as React from 'react';

import styles from './Slider.module.scss';
import { cx } from './utils';

export interface SliderProps extends React.HTMLProps<HTMLInputElement> {}

export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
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
  const [value, setValue] = React.useState(initialValue);
  const onChange: React.ChangeEventHandler<HTMLInputElement> = (e) =>
    setValue(+e.currentTarget.value);

  return { value: Number(value), onChange };
}
