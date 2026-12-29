import styles from './Switch.module.scss';

import {
  type ChangeEvent,
  type HTMLProps,
  type ReactNode,
  use,
  useId,
  useRef,
} from 'react';

import { useCheckboxGroupContext, useCheckboxState } from './Checkbox';
import { CheckboxGroupContext } from './CheckboxGroup';
import { checkedChange } from './checkedChange';
import { useHapticsProvider } from './haptics';
import { useResetChecked } from './useFormReset';
import { cx, useForkedRef } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface SwitchProps extends HTMLProps<HTMLInputElement> {
  error?: boolean;
  /** A second line of muted text under the label. */
  description?: ReactNode;
  /**
   * Where the label goes. `'start'` puts the label first and the toggle at
   * the end of the row, like in a settings list. Default `'end'`.
   */
  labelPosition?: 'start' | 'end';
}

export function Switch({
  children,
  error,
  description,
  labelPosition = 'end',
  style,
  className,
  ref: userRef,
  ...props
}: SwitchProps) {
  const inputProps = useSwitchContext(props);
  const haptic = useHapticsProvider();
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useForkedRef(userRef, inputRef);
  useResetChecked(inputRef, inputProps.checked);
  const group = use(CheckboxGroupContext);
  // The option's own error wins over the group's.
  const isInvalid = error ?? group?.error;
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;

  // With a description, the label text alone names the switch, and the
  // description describes it.
  const describedProps = description
    ? {
        'aria-labelledby':
          props['aria-labelledby'] ??
          (props['aria-label'] ? undefined : labelId),
        'aria-describedby': cx(props['aria-describedby'], descriptionId),
      }
    : {};

  return (
    <label
      className={cx(styles.root, group && styles.inGroup, className)}
      style={style}
      data-disabled={inputProps.disabled}
      data-checked={inputProps.checked}
      data-error={!!isInvalid}
      data-label-position={labelPosition}
    >
      <VisuallyHidden
        // oxlint-disable-next-line typescript/no-explicit-any -- `HTMLProps` has an `as` of its own, a string
        as={'input' as any}
        type="checkbox"
        role="switch"
        {...props}
        // Without `checked` (uncontrolled) it is left out, and screen readers
        // use the state of the checkbox.
        aria-checked={inputProps.checked}
        aria-invalid={isInvalid ? 'true' : (props['aria-invalid'] ?? 'false')}
        {...inputProps}
        // A tick when the user toggles it: from the app's HapticsProvider,
        // or else from iOS, which ticks for a native switch.
        {...(haptic == null && { switch: '' })}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (checkedChange(e, inputProps.checked, inputProps.onChange)) {
            haptic?.('selection');
          }
        }}
        {...describedProps}
        ref={ref}
      />
      <span className={styles.input}>
        <span className={styles.dot} />
      </span>

      <span className={styles.label}>
        {description ? (
          <span id={labelId} className={styles.title}>
            {children}
          </span>
        ) : (
          children
        )}
        {description && (
          <span id={descriptionId} className={styles.description}>
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export const useSwitchContext = useCheckboxGroupContext;
export const useSwitchState = useCheckboxState;
