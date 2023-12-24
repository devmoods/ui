import {
  type HTMLProps,
  type ChangeEventHandler,
  useMemo,
  useState,
  useCallback,
  type ChangeEvent,
  type ReactNode,
  forwardRef,
  useContext,
} from 'react';

import { Stack } from './Layout';
import styles from './RadioGroup.module.scss';
import { createNamedContext, cx, forwardRefWithAs } from './utils';

type RadioValue = HTMLProps<HTMLInputElement>['value'];

export interface RadioGroupProps {
  name?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  error?: boolean;
  value?: RadioValue;
  disabled?: boolean;
  variant?: 'normal' | 'toggleGroup';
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
      variant = 'normal',
      ...props
    },
    ref,
  ) {
    const contextValue = useMemo(
      () => ({
        name,
        disabled,
        isChecked: (radioValue: RadioValue) => value === radioValue,
        onChange,
      }),
      [name, value, onChange, disabled],
    );

    return (
      <RadioGroupContext.Provider value={contextValue}>
        <Component
          ref={ref}
          role="radiogroup"
          data-radio-group={name}
          data-variant={variant}
          {...props}
          data-error={!!error}
          aria-disabled={!!disabled}
          className={cx(styles.radioGroup, props.className)}
        >
          {children}
        </Component>
      </RadioGroupContext.Provider>
    );
  },
);

export const RadioGroupContext = createNamedContext<{
  onChange: ChangeEventHandler<HTMLInputElement>;
  isChecked: (value: RadioValue) => boolean;
  name?: string;
  disabled?: boolean;
} | null>('RadioGroupContext', null);

export function useRadioGroupState(
  initialValue?: string,
): Pick<RadioGroupProps, 'value' | 'onChange'> {
  const [value, setValue] = useState(initialValue);

  const onChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setValue(e.target.value),
    [],
  );

  return {
    value,
    onChange,
  };
}

export interface RadioProps
  extends Omit<HTMLProps<HTMLInputElement>, 'children'> {
  error?: boolean;
  children?: ((checked: boolean) => ReactNode) | ReactNode;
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
export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  { children, className, style, error, ...props },
  forwardedRef,
) {
  const inputProps = useRadioGroupContext(props);
  return (
    <label
      className={cx(styles.root, className)}
      data-checked={inputProps.checked}
      data-error={error}
      aria-disabled={inputProps.disabled}
      style={style}
    >
      {/* eslint-disable-next-line */}
      <input
        ref={forwardedRef}
        {...props}
        className={cx('dmk-visually-hidden', styles.input)}
        aria-checked={inputProps.checked}
        aria-invalid={error ? 'true' : 'false'}
        type="radio"
        {...inputProps}
      />
      <span className={styles.radio} aria-hidden="true" />
      <span>
        {typeof children === 'function'
          ? (children as any)(inputProps.checked)
          : children}
      </span>
    </label>
  );
});

export function useRadioGroupContext(
  props: RadioProps,
): Pick<RadioProps, 'value' | 'name' | 'checked' | 'disabled' | 'onChange'> {
  const context = useContext(RadioGroupContext);
  if (context == null) {
    return props;
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked(props.value as unknown as string),
    disabled: context.disabled,
    onChange: context.onChange,
  };
}

export const InlineRadioGroupLayout = forwardRefWithAs<
  Record<string, unknown>,
  'div'
>(function InlineRadioGroupLayout(props, ref) {
  return <Stack ref={ref} horizontal {...props} />;
});

export const StandardRadioGroupLayout = forwardRefWithAs<
  Record<string, unknown>,
  'div'
>(function StandardRadioGroupLayout(props, ref) {
  return <Stack ref={ref} spacing="s" {...props} />;
});
