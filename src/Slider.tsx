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
  }
);
