import { type FieldProps, type StringSchema } from '../index.js';

export interface HelpTextWidgetProps extends FieldProps<StringSchema, string> {}

export function HelpTextWidget({ schema, path }: HelpTextWidgetProps) {
  if (!schema.title && !schema.description && !schema.const) {
    return null;
  }

  return (
    <div data-bitiforms-helptext data-field-path={path}>
      {schema.title && <h4>{schema.title}</h4>}
      {schema.description || schema.const || ''}
    </div>
  );
}
