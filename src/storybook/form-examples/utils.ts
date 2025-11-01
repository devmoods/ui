import { type Type } from 'arktype';

import {
  attachMetadataSchemaModifier,
  modifySchema,
  type ObjectSchema,
  type SchemaModifier,
} from '../../forms';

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
