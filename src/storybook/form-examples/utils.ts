import {
  attachMetadataSchemaModifier,
  modifySchema,
  type ObjectSchema,
  type SchemaModifier,
} from '@devmoods/forms';
import { type Type } from 'arktype';

export const fromArktype = (t: Type) => {
  return t.toJsonSchema() as ObjectSchema<any>;
};

export const withOptions = (options: Record<string, any>): SchemaModifier => {
  return (schema) => {
    return modifySchema(
      schema,
      attachMetadataSchemaModifier(options),
    ) as ObjectSchema<any>;
  };
};
