import { render } from '@testing-library/react';
import { type ReactElement } from 'react';

import { FormConfigProvider } from '../context';
import { Field } from '../Field';
import { type FormBaseSchema, type FormRendererProps } from '../types';
import { widgets } from '../widgets-dom';

export function renderWithFormConfig(
  ui: ReactElement,
  extraWidgets = {},
): ReturnType<typeof render> {
  return render(
    <FormConfigProvider widgets={{ ...widgets, ...extraWidgets }}>
      {ui}
    </FormConfigProvider>,
  );
}

export function TestFormRenderer<T extends FormBaseSchema>({
  steps,
  onSubmit,
}: FormRendererProps<T>) {
  return (
    <form onSubmit={onSubmit} noValidate>
      {steps.flatMap((step) => {
        return Object.keys(step.fields).map((field) => {
          return (
            <Field
              key={field}
              {...step.fields[field as keyof typeof step.fields]}
            />
          );
        });
      })}

      <button type="submit">Submit</button>
    </form>
  );
}
