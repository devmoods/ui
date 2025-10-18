import { type ChangeEventHandler } from 'react';

import {
  type BooleanSchema,
  type FieldProps,
  hasErrors,
  useRevealErrors,
} from '..';

export interface CheckboxWidgetProps extends FieldProps<BooleanSchema> {}

export function CheckboxWidget({
  name,
  value,
  onChange,
  schema,
  errors,
  texts,
}: CheckboxWidgetProps) {
  const revealErrors = useRevealErrors();

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    const { checked } = e.currentTarget;
    return onChange({
      target: {
        name,
        value: checked,
      },
    });
  };

  const error = revealErrors.value && hasErrors(errors);

  return (
    <div data-has-error={error}>
      <label>
        <input
          type="checkbox"
          checked={value || false}
          onChange={handleChange}
          onBlur={revealErrors.enable}
          aria-invalid={error}
        />
        {schema.title}
      </label>

      {error && <div role="alert">{texts?.['errors.checkbox.required']}</div>}
    </div>
  );
}
