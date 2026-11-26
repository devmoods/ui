import { useMemo } from 'react';

import { useFormConfig } from './context';
import {
  type Schema,
  type StringSchema,
  isBooleanSchema,
  isIntegerSchema,
  isNumberSchema,
  isStringSchema,
} from './types';

type SelectOption = [string, string];

export interface EnumerationOptions {
  values: SelectOption[];
  fromSchemaValue: (schemaValue: any) => any;
  toSchemaValue: (inputValue: any) => any;
}

export function getEnumValueAndLabel(schema: StringSchema) {
  if (!schema.enum) {
    return [];
  }

  const options: [string, string][] = [];
  for (let i = 0; i < schema.enum.length; i++) {
    options.push([
      schema.enum[i]!,
      (schema.$enumNames?.[i] || schema.enum[i])!,
    ]);
  }
  return options;
}

/**
 * A helper for building different widgets that enumerates
 * values such as Select and Radio Groups.
 */
export function useEnumeration(schema: Schema): EnumerationOptions {
  const { texts } = useFormConfig();

  return useMemo(() => {
    if (isStringSchema(schema)) {
      const toSchemaValue = (x: string | null) => x;
      const fromSchemaValue = (x: string | null) => x;

      let options: SelectOption[] = [];

      if (schema.enum) {
        options = getEnumValueAndLabel(schema);
      } else if (schema.oneOf) {
        options = schema.oneOf.map((subschema) => {
          const constValue = subschema.const
            ? subschema.const
            : subschema.enum
              ? subschema.enum[0]!
              : '';

          return [constValue, subschema.title || constValue];
        });
      } else if (schema.anyOf) {
        options = schema.anyOf.map((subschema) => {
          const constValue = subschema.const
            ? subschema.const
            : subschema.enum
              ? subschema.enum[0]!
              : '';

          return [constValue, subschema.title || constValue];
        });
      }

      return { values: options, fromSchemaValue, toSchemaValue };
    }

    if (isBooleanSchema(schema)) {
      const toSchemaValue = (value: string | null): boolean | null => {
        switch (value) {
          case 'yes':
            return true;
          case 'no':
            return false;
          default:
            return null;
        }
      };

      const fromSchemaValue = (value: boolean | null | undefined) => {
        if (value === true) {
          return 'yes';
        } else if (value === false) {
          return 'no';
        } else {
          return null;
        }
      };

      const values: SelectOption[] = [
        ['yes', texts['boolean.yes']!],
        ['no', texts['boolean.no']!],
      ];

      return { values, fromSchemaValue, toSchemaValue };
    }

    if (isNumberSchema(schema) || isIntegerSchema(schema)) {
      const toSchemaValue = (x: string | null): number => parseInt(x ?? '', 10);
      const options: SelectOption[] = [];

      for (let i = schema.minimum ?? 0; i <= (schema.maximum ?? 20); i++) {
        options.push([`${i}`, `${i}`]);
      }

      const fromSchemaValue = (x: number | null) => `${x ?? ''}`;

      return { values: options, fromSchemaValue, toSchemaValue };
    }

    throw new Error('Invalid schema given to SelectWidget');
  }, [schema, texts]);
}
