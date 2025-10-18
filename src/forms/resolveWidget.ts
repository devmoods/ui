import { Fragment, type ComponentType } from 'react';

import {
  type Schema,
  isArraySchema,
  isBooleanSchema,
  isIntegerSchema,
  isNullSchema,
  isNumberSchema,
  isObjectSchema,
  isStringSchema,
} from './types';

function _resolveWidget(
  schema: Schema,
  widgets: { [key: string]: ComponentType<any> },
): ComponentType<any> {
  if (schema.$bitiforms && schema.$bitiforms.widget) {
    const widget = schema.$bitiforms.widget;
    if (!Object.prototype.hasOwnProperty.call(widgets, widget)) {
      throw new Error(`Unknown widget ${widget}`);
    }

    return widgets[widget];
  }

  if (isNullSchema(schema)) {
    return Fragment;
  }

  if (isArraySchema(schema)) {
    return isStringSchema(schema.items)
      ? widgets.CheckboxGroupWidget
      : widgets.ArrayWidget;
  }

  if (isObjectSchema(schema)) {
    return widgets.ObjectWidget;
  }

  if (isBooleanSchema(schema)) {
    return widgets.CheckboxWidget;
  }

  if (isStringSchema(schema)) {
    if (schema.enum) {
      return widgets.RadioGroupWidget;
    }

    if (schema.oneOf || schema.anyOf) {
      return widgets.RadioGroupWidget;
    }

    if (schema.format && schema.format.startsWith('date')) {
      return widgets.DateWidget;
    }
  }

  if (isNumberSchema(schema) || isIntegerSchema(schema)) {
    return widgets.NumberWidget;
  }

  return widgets.TextInputWidget;
}

export function resolveWidget(
  schema: Schema,
  widgets: { [key: string]: ComponentType<any> },
): ComponentType<any> {
  const widget = _resolveWidget(schema, widgets);
  if (widget == null) {
    throw new Error(
      `Resolved widget is undefined for schema ${JSON.stringify(schema)}`,
    );
  }
  return widget;
}
