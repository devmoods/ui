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
  isChecked: (value: string) => boolean;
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
        onChange: (e) => {
          const { checked, value } = e.target;
          const valueSet = new Set(values);

          if (checked) {
            valueSet.add(value);
          } else {
            valueSet.delete(value);
          }

          onChange([...valueSet]);
        },
        isChecked(checkboxValue) {
          return values.includes(checkboxValue);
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
>(function StandardCheckboxGroupLayout(props) {
  return <Stack spacing="s" {...props} />;
});
