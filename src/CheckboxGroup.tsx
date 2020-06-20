import React, { ReactNode, createContext, ChangeEvent, useMemo } from 'react';

type Props = {
  value: string[];
  onChange: (value: string[]) => void;
  children: ReactNode;
};

export const CheckboxGroupContext = createContext<{
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  isChecked: (value: string) => boolean;
} | null>(null);

export function CheckboxGroup({ value: values, children, onChange }: Props) {
  const contextValue = useMemo(
    () => ({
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
    <div role="group">
      <CheckboxGroupContext.Provider value={contextValue}>
        {children}
      </CheckboxGroupContext.Provider>
    </div>
  );
}
