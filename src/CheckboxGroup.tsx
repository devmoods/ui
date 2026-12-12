import styles from './Checkbox.module.scss';
import chipStyles from './Chip.module.scss';

import {
  useMemo,
  type ReactNode,
  useState,
  type ChangeEventHandler,
} from 'react';

import { Stack } from './Layout';
import { createNamedContext, cx, withAs } from './utils';

export interface CheckboxGroupProps {
  name: string;
  value: string[];
  onChange: (value: string[]) => void;
  children: ReactNode;
  error?: boolean;
  disabled?: boolean;
  /**
   * `'chips'` shows the options as separate pills that wrap over several
   * lines, for filters.
   */
  variant?: 'normal' | 'chips';
}

interface ContextValue {
  name: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  disabled?: boolean;
  error?: boolean;
  variant?: CheckboxGroupProps['variant'];
  isChecked: (value: unknown) => boolean;
}

export const CheckboxGroupContext = createNamedContext<ContextValue | null>(
  'CheckboxGroupContext',
  null,
);

export const CheckboxGroup = withAs<CheckboxGroupProps, 'div'>(
  function CheckboxGroup({
    variant = 'normal',
    as: Component = variant === 'chips' ? 'div' : StandardCheckboxGroupLayout,
    name,
    value: values,
    children,
    onChange,
    error,
    disabled,
    ...props
  }) {
    const contextValue = useMemo<ContextValue>(
      () => ({
        name,
        disabled,
        error,
        variant,
        // The value from the DOM is always text, like "1", also when the
        // option's `value` is the number 1. So values are compared as text.
        onChange: (e) => {
          const { checked, value } = e.target;
          const others = values.filter((item) => String(item) !== value);
          onChange(checked ? [...others, value] : others);
        },
        isChecked(checkboxValue) {
          return (
            checkboxValue != null &&
            values.some((item) => String(item) === String(checkboxValue))
          );
        },
      }),
      [values, onChange, disabled, error, name, variant],
    );

    return (
      <CheckboxGroupContext value={contextValue}>
        <Component
          role="group"
          data-checkbox-group={name}
          data-variant={variant}
          data-error={!!error}
          aria-disabled={!!disabled}
          {...props}
          className={cx(
            styles.group,
            variant === 'chips' && chipStyles.group,
            props.className,
          )}
        >
          {children}
        </Component>
      </CheckboxGroupContext>
    );
  },
);

export function useCheckboxGroupState(initialValues: string[] = []) {
  const [values, setValues] = useState(initialValues);
  return {
    value: values,
    onChange: setValues,
  };
}

export const InlineCheckboxGroupLayout = withAs<Record<string, unknown>, 'div'>(
  function InlineCheckboxGroupLayout(props) {
    return <Stack horizontal {...props} />;
  },
);

export const StandardCheckboxGroupLayout = withAs<
  Record<string, unknown>,
  'div'
>(function StandardCheckboxGroupLayout({ className, ...props }) {
  return (
    <Stack
      spacing="s"
      {...props}
      // A spacing given by the caller is kept on touch screens too.
      className={cx(props.spacing == null && styles.options, className)}
    />
  );
});
