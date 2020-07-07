import React, { ReactNode, ChangeEvent, useMemo, useState } from 'react';
import { createNamedContext } from './utils';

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

export function CheckboxGroup({
  name,
  value: values,
  children,
  onChange,
  disabled
}: CheckboxGroupProps) {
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
    <div role="group" data-checkbox-group={name}>
      <CheckboxGroupContext.Provider value={contextValue}>
        {children}
      </CheckboxGroupContext.Provider>
    </div>
  );
}

export function useCheckboxGroupState(initialValues: string[] = []) {
  const [values, setValues] = useState(initialValues);
  return {
    value: values,
    onChange: setValues
  };
}
