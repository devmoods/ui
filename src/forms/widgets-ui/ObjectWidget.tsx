import {
  ObjectField,
  type ObjectFieldProps,
  type ObjectSchema,
} from '../index.js';

export interface ObjectWidgetProps<
  T extends ObjectSchema,
> extends ObjectFieldProps<T> {}

export function ObjectWidget<T extends ObjectSchema>(
  props: ObjectWidgetProps<T>,
) {
  return <ObjectField {...props} />;
}
