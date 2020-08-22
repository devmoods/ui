import React, { ChangeEvent, ReactNode, useMemo, useState } from 'react';

import { Stack } from './Layout';
import { createNamedContext, forwardRefWithAs } from './utils';

export interface CheckboxGroupProps {
  name: string;
  value: string[];
  onChange: (value: string[]) => void;
  children: ReactNode;
  disabled?: boolean;
}

export const CheckboxGroupContext = createNamedContext<{
  name: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  isChecked: (value: string) => boolean;
} | null>('CheckboxGroupContext', null);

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
    const contextValue = useMemo(
      () => ({
        name,
        disabled,
        onChange: (e: ChangeEvent<HTMLInputElement>) => {
          const { checked, value } = e.target;
          const valueSet = new Set(values);

          if (checked) {
            valueSet.add(value);
          } else {
            valueSet.delete(value);
          }

          onChange([...valueSet]);
        },
        isChecked(checkboxValue: string) {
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
  const [values, setValues] = useState(initialValues);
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
