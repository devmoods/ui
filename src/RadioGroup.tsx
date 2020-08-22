import * as React from 'react';

import styles from './RadioGroup.module.css';
import { cx } from './utils';
import { createNamedContext, forwardRefWithAs } from './utils';
import { VisuallyHidden } from './VisuallyHidden';
import { Stack } from '.';

type RadioValue = React.HTMLProps<HTMLInputElement>['value'];

export interface RadioGroupProps {
  name?: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  error?: boolean;
  value?: RadioValue;
  disabled?: boolean;
}

export const RadioGroup = forwardRefWithAs<RadioGroupProps, 'div'>(
  function RadioGroup(
    {
      as: Component = StandardRadioGroupLayout,
      name,
      value,
      onChange,
      disabled,
      children,
      error,
      ...props
    },
    ref
  ) {
    const contextValue = React.useMemo(
      () => ({
        name,
        disabled,
        isChecked: (radioValue: RadioValue) => value === radioValue,
        onChange
      }),
      [name, value, onChange, disabled]
    );

    return (
      <RadioGroupContext.Provider value={contextValue}>
        <Component
          ref={ref}
          role="radiogroup"
          data-radio-group={name}
          {...props}
          className={cx(
            styles.radioGroup,
            props.className,
            error && styles.error
          )}
        >
          {children}
        </Component>
      </RadioGroupContext.Provider>
    );
  }
);

export const RadioGroupContext = createNamedContext<{
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  isChecked: (value: RadioValue) => boolean;
  name?: string;
  disabled?: boolean;
} | null>('RadioGroupContext', null);

export function useRadioGroupState(
  initialValue?: string
): Pick<RadioGroupProps, 'value' | 'onChange'> {
  const [value, setValue] = React.useState(initialValue);

  const onChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
    []
  );

  return {
    value,
    onChange
  };
}

export interface RadioProps extends React.HTMLProps<HTMLInputElement> {
  error?: boolean;
  children?: ((checked: boolean) => React.ReactNode) | React.ReactNode;
  className?: string;
}

/**
 * `<Radio />` renders a custom styled radio button input element
 *
 * ```tsx
 * <Radio value="1" checked>Option 1</Radio>
 * ```
 *
 * When used inside `<RadioGroup />` the group controls
 * the `checked` prop
 */
export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  function Radio(
    { children, className, style, error, ...props },
    forwardedRef
  ) {
    const inputProps = useRadioGroupContext(props);
    return (
      <label
        className={cx(
          styles.root,
          inputProps.disabled && styles.disabled,
          error && styles.error,
          className
        )}
        style={style}
      >
        <input
          ref={forwardedRef}
          {...props}
          className={cx('dmk-visually-hidden', styles.input)}
          aria-checked={inputProps.checked}
          aria-invalid={error ? 'true' : 'false'}
          type="radio"
          {...inputProps}
        />
        <span className={styles.radio} />
        <span>
          {typeof children === 'function'
            ? (children as any)(inputProps.checked)
            : children}
        </span>
      </label>
    );
  }
);

export function useRadioGroupContext(
  props: RadioProps
): Pick<RadioProps, 'value' | 'name' | 'checked' | 'disabled' | 'onChange'> {
  const context = React.useContext(RadioGroupContext);
  if (context == null) {
    return props;
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked((props.value as unknown) as string),
    disabled: context.disabled,
    onChange: context.onChange
  };
}

export const InlineRadioGroupLayout = forwardRefWithAs<{}, 'div'>(
  function InlineRadioGroupLayout({ as: Component = 'div', ...props }, ref) {
    return <Stack ref={ref} horizontal {...props} />;
  }
);

export const StandardRadioGroupLayout = forwardRefWithAs<{}, 'div'>(
  function StandardRadioGroupLayout({ as: Component = 'div', ...props }, ref) {
    return <Stack ref={ref} spacing="s" {...props} />;
  }
);
