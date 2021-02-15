import * as React from 'react';

import { Stack } from './Layout';
import { createNamedContext, forwardRefWithAs } from './utils';

export interface CheckboxGroupProps {
  name: string;
  value: string[];
  onChange: (value: string[]) => void;
  children: React.ReactNode;
  disabled?: boolean;
}

interface ContextValue {
  name: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
  disabled?: boolean;
  isChecked: (value: string) => boolean;
}

export const CheckboxGroupContext = createNamedContext<ContextValue | null>(
  'CheckboxGroupContext',
  null
);

export const CheckboxGroup = forwardRefWithAs<CheckboxGroupProps, 'div'>(
  function CheckboxGroup(
    {
      as: Component = StandardCheckboxGroupLayout,
      name,
      value: values,
      children,
      onChange,
      disabled,
      ...props
    },
    forwardedRef
  ) {
    const contextValue = React.useMemo<ContextValue>(
      () => ({
        name,
        disabled,
        onChange: e => {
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
        }
      }),
      [values, onChange]
    );

    return (
      <CheckboxGroupContext.Provider value={contextValue}>
        <Component
          ref={forwardedRef}
          role="group"
          data-checkbox-group={name}
          {...props}
        >
          {children}
        </Component>
      </CheckboxGroupContext.Provider>
    );
  }
);

export function useCheckboxGroupState(initialValues: string[] = []) {
  const [values, setValues] = React.useState(initialValues);
  return {
    value: values,
    onChange: setValues
  };
}

export const InlineCheckboxGroupLayout = forwardRefWithAs<{}, 'div'>(
  function InlineCheckboxGroupLayout({ as: Component = 'div', ...props }, ref) {
    return <Stack ref={ref} horizontal {...props} />;
  }
);

export const StandardCheckboxGroupLayout = forwardRefWithAs<{}, 'div'>(
  function StandardCheckboxGroupLayout(
    { as: Component = 'div', ...props },
    ref
  ) {
    return <Stack ref={ref} spacing="s" {...props} />;
  }
);
