import { type ChangeEventHandler } from 'react';

import { Checkbox, TextErrorMessage } from '../../index.js';
import {
  type BooleanSchema,
  type FieldProps,
  hasErrors,
  useRevealErrors,
} from '../index.js';

export interface CheckboxWidgetProps extends FieldProps<BooleanSchema> {}

export function CheckboxWidget({
  name,
  value,
  onChange,
  schema,
  errors,
  texts,
  path,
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
    <div data-field-path={path}>
      <Checkbox
        checked={value || false}
        onChange={handleChange}
        onBlur={revealErrors.enable}
        error={error}
      >
        {schema.title}
      </Checkbox>

      {error && (
        <TextErrorMessage role="alert">
          {texts?.['errors.checkbox.required']}
        </TextErrorMessage>
      )}
    </div>
  );
}
