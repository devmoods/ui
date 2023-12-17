import * as React from 'react';

import { useCheckboxGroupContext, useCheckboxState } from './Checkbox';
import styles from './Switch.module.scss';
import { cx } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface SwitchProps extends React.HTMLProps<HTMLInputElement> {
  error?: boolean;
}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  function Switch(
    { children, error, style, className, ...props },
    forwardedRef,
  ) {
    const inputProps = useSwitchContext(props);
    return (
      <label
        className={cx(styles.root, className)}
        style={style}
        aria-disabled={inputProps.disabled}
        data-checked={inputProps.checked}
        data-error={!!error}
      >
        <VisuallyHidden
          as={'input' as any}
          ref={forwardedRef}
          type="checkbox"
          {...props}
          aria-invalid={error ? 'true' : 'false'}
          {...inputProps}
        />
        <div className={styles.input}>
          <div className={styles.dot} />
        </div>

        <span className={styles.label}>{children}</span>
      </label>
    );
  },
);

export const useSwitchContext = useCheckboxGroupContext;
export const useSwitchState = useCheckboxState;
