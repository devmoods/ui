import { type FieldProps, type StringSchema } from '..';

export interface HelpTextWidgetProps extends FieldProps<StringSchema, string> {}

export function HelpTextWidget({ schema }: HelpTextWidgetProps) {
  if (!schema.title && !schema.description && !schema.const) {
    return null;
  }

  return (
    <div data-bitiforms-helptext>
      {schema.title && <h4>{schema.title}</h4>}
      {schema.description || schema.const || ''}
    </div>
  );
}
