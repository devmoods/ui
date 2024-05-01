import {
  useMemo,
  type ReactNode,
  useState,
  type ChangeEventHandler,
} from 'react';

import { Stack } from './Layout';
import { createNamedContext, withAs } from './utils';

export interface CheckboxGroupProps {
  name: string;
  value: string[];
  onChange: (value: string[]) => void;
  children: ReactNode;
  error?: boolean;
  disabled?: boolean;
}

interface ContextValue {
  name: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  disabled?: boolean;
  isChecked: (value: string) => boolean;
}

export const CheckboxGroupContext = createNamedContext<ContextValue | null>(
  'CheckboxGroupContext',
  null,
);

export const CheckboxGroup = withAs<CheckboxGroupProps, 'div'>(
  function CheckboxGroup({
    as: Component = StandardCheckboxGroupLayout,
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
      [values, onChange, disabled, name],
    );

    return (
      <CheckboxGroupContext.Provider value={contextValue}>
        <Component
          role="group"
          data-checkbox-group={name}
          data-error={!!error}
          aria-disabled={!!disabled}
          {...props}
        >
          {children}
        </Component>
      </CheckboxGroupContext.Provider>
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
