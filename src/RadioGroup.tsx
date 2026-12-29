import chipStyles from './Chip.module.scss';
import styles from './RadioGroup.module.scss';

import {
  type HTMLProps,
  type ChangeEventHandler,
  useMemo,
  useState,
  useCallback,
  type ChangeEvent,
  type ReactNode,
  use,
  useId,
  useRef,
} from 'react';

import { checkedChange } from './checkedChange';
import { Stack } from './Layout';
import { useResetChecked } from './useFormReset';
import { createNamedContext, cx, useForkedRef, withAs } from './utils';

type RadioValue = HTMLProps<HTMLInputElement>['value'];

export interface RadioGroupProps {
  name?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  error?: boolean;
  value?: RadioValue;
  disabled?: boolean;
  /**
   * `'toggleGroup'` joins the options in one box. `'chips'` shows separate
   * pills that wrap over several lines, for filters.
   */
  variant?: 'normal' | 'toggleGroup' | 'chips';
}

export const RadioGroup = withAs<RadioGroupProps, 'div'>(function RadioGroup({
  variant = 'normal',
  as: Component = variant === 'chips' ? 'div' : StandardRadioGroupLayout,
  name,
  value,
  onChange,
  disabled,
  children,
  error,
  ...props
}) {
  // Radios only form a group (one tab stop, arrow keys) when they share a
  // name, so make one up when the user does not give one.
  const fallbackName = useId();
  const groupName = name || fallbackName;
  const contextValue = useMemo(
    () => ({
      name: groupName,
      disabled,
      error,
      variant,
      // The value from the DOM is always text, like "1", also when the
      // option's `value` is the number 1. So values are compared as text.
      // Without a value, no option is checked.
      isChecked: (radioValue: RadioValue) =>
        value != null &&
        radioValue != null &&
        String(value) === String(radioValue),
      onChange,
    }),
    [groupName, value, onChange, disabled, error, variant],
  );

  return (
    <RadioGroupContext value={contextValue}>
      <Component
        role="radiogroup"
        data-radio-group={name}
        data-variant={variant}
        {...props}
        data-error={!!error}
        aria-disabled={!!disabled}
        className={cx(
          styles.radioGroup,
          variant === 'chips' && chipStyles.group,
          props.className,
        )}
      >
        {children}
      </Component>
    </RadioGroupContext>
  );
});

export const RadioGroupContext = createNamedContext<{
  onChange: ChangeEventHandler<HTMLInputElement>;
  isChecked: (value: RadioValue) => boolean;
  name?: string;
  disabled?: boolean;
  error?: boolean;
  variant?: RadioGroupProps['variant'];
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

export interface RadioProps extends Omit<
  HTMLProps<HTMLInputElement>,
  'children'
> {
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
export function Radio({
  children,
  className,
  style,
  error,
  ref: userRef,
  ...props
}: RadioProps) {
  const { error: groupError, ...inputProps } = useRadioGroupContext({
    ...props,
    error,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useForkedRef(userRef, inputRef);
  useResetChecked(inputRef, inputProps.checked);
  const ariaInvalid =
    props['aria-invalid'] === true || props['aria-invalid'] === 'true';
  const isInvalid = ariaInvalid ? true : groupError;
  const isChip = use(RadioGroupContext)?.variant === 'chips';

  return (
    <label
      className={cx(isChip ? chipStyles.chip : styles.root, className)}
      data-checked={inputProps.checked}
      data-error={isInvalid}
      data-disabled={inputProps.disabled}
      style={style}
    >
      {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
      <input
        {...props}
        className={cx('dmk-visually-hidden', styles.input)}
        aria-checked={inputProps.checked}
        // oxlint-disable-next-line jsx_a11y/role-supports-aria-props
        aria-invalid={isInvalid ? 'true' : (props['aria-invalid'] ?? 'false')}
        type="radio"
        {...inputProps}
        onChange={(e) => {
          checkedChange(e, inputProps.checked, inputProps.onChange);
        }}
        ref={ref}
      />
      {!isChip && <span className={styles.radio} aria-hidden="true" />}
      <span className={isChip ? chipStyles.content : styles.content}>
        {typeof children === 'function'
          ? children(inputProps.checked as boolean)
          : children}
      </span>
    </label>
  );
}

export function useRadioGroupContext(
  props: RadioProps,
): Pick<
  RadioProps,
  'value' | 'name' | 'checked' | 'disabled' | 'error' | 'onChange'
> {
  const context = use(RadioGroupContext);
  if (context == null) {
    // Only these, as the option spreads its other props itself.
    return {
      value: props.value,
      name: props.name,
      checked: props.checked,
      disabled: props.disabled,
      error: props.error,
      onChange: props.onChange,
    };
  }

  return {
    value: props.value,
    name: context.name,
    checked: context.isChecked(props.value as unknown as string),
    // A single option can be disabled even when the group is not.
    disabled: context.disabled || props.disabled,
    // The option's own error wins over the group's.
    error: props.error ?? context.error,
    // Call the option's own onChange too. It can call preventDefault() to
    // keep the group from changing.
    onChange: (e) => {
      props.onChange?.(e);
      if (!e.defaultPrevented) {
        context.onChange(e);
      }
    },
  };
}

export const InlineRadioGroupLayout = withAs<Record<string, unknown>, 'div'>(
  function InlineRadioGroupLayout(props) {
    return <Stack horizontal {...props} />;
  },
);

export const StandardRadioGroupLayout = withAs<Record<string, unknown>, 'div'>(
  function StandardRadioGroupLayout({ className, ...props }) {
    return (
      <Stack
        spacing="s"
        {...props}
        // A spacing given by the caller is kept on touch screens too.
        className={cx(props.spacing == null && styles.options, className)}
      />
    );
  },
);
