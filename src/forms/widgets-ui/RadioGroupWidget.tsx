import { Fragment, type ReactNode } from 'react';

import { Description } from './Description.js';

import { Legend, Radio, RadioGroup, TextErrorMessage } from '../../index.js';
import {
  type FieldProps,
  type PrimitiveSchema,
  useEnumeration,
  useSchemaWidget,
} from '../index.js';

export type RadioGroupWidgetRenderOption = (props: {
  label: string;
  value: string;
  index: number;
  disabled: boolean;
}) => ReactNode;

export interface RadioGroupWidgetProps extends FieldProps<PrimitiveSchema> {
  renderOption?: RadioGroupWidgetRenderOption;
  className?: string;
}

const defaultRenderOption: RadioGroupWidgetRenderOption = ({
  value,
  label,
  disabled,
}) => {
  return (
    <Radio value={value} disabled={disabled}>
      {label}
    </Radio>
  );
};

export function RadioGroupWidget({
  className,
  renderOption = defaultRenderOption,
  texts,
  ...widgetProps
}: RadioGroupWidgetProps) {
  const { values, fromSchemaValue, toSchemaValue } = useEnumeration(
    widgetProps.schema,
  );

  const { onBlur, onChange, schema, id, error, name, value, disabled } =
    useSchemaWidget(widgetProps, toSchemaValue);

  return (
    <div aria-labelledby={`${id}-legend`} data-field-path={widgetProps.path}>
      <Legend error={!!error} id={`${id}-legend`}>
        {schema.title}
      </Legend>

      {schema.description && (
        <Description id={`${id}_description`}>{schema.description}</Description>
      )}

      <RadioGroup
        name={name}
        id={id}
        className={className}
        error={!!error}
        value={fromSchemaValue(value) ?? ''}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
      >
        {values.map(([optionValue, label], index) => (
          <Fragment key={optionValue}>
            {renderOption({
              value: optionValue,
              label: label,
              disabled: disabled || false,
              index,
            })}
          </Fragment>
        ))}
      </RadioGroup>

      {error && (
        <TextErrorMessage>
          {texts?.['errors.radiogroup.required']}
        </TextErrorMessage>
      )}
    </div>
  );
}
