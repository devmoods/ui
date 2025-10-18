import { isObjectSchema, type ObjectSchema, type Schema } from '../types';

export function isEnumerableSchema(
  schema: Schema,
): schema is Extract<Schema, { enum?: any; $enumNames?: any }> {
  return !!(schema as any).enum;
}

export function attachMetadataSchemaModifier(
  options: { [key: string]: any } = {},
): SchemaModifier {
  return (subschema, path) => {
    const titleKey = path.concat(['title']).join('.');
    const descriptionKey = path.concat(['description']).join('.');
    const bitiformsKey = path.concat(['$bitiforms']).join('.');

    const result = { ...subschema } as any;

    result.title = options[titleKey] || result.title;
    result.description = options[descriptionKey] || result.description;

    if (
      isObjectSchema(subschema) &&
      Object.keys(subschema.properties ?? {}).length > 0
    ) {
      result.$bitiforms = {
        ...result.$bitiforms,
        propertyOrder:
          (subschema.$bitiforms ?? {}).propertyOrder ||
          Object.keys(subschema.properties!),
      };
    }

    if (bitiformsKey in options) {
      result.$bitiforms = {
        ...result.$bitiforms,
        ...options[bitiformsKey],
      };
    }

    if (isEnumerableSchema(subschema)) {
      result.$enumNames = [...(subschema.$enumNames || [])];
      for (let i = 0; i < result.enum.length; i++) {
        const enumNameKey = `${path.concat(result.enum[i]).join('.')}`;
        result.$enumNames[i] =
          options[enumNameKey] || result.$enumNames[i] || result.enum[i];
      }
    }

    return result;
  };
}

export type SchemaModifier = (subschema: Schema, path: string[]) => Schema;

export function modifySchema<T extends Schema>(
  schema: T,
  fn: SchemaModifier,
): T;
export function modifySchema<T extends Schema>(
  schema: T,
  path: string[],
  fn: SchemaModifier,
): Schema;
export function modifySchema<T extends Schema>(
  schema: T,
  path: string[] | SchemaModifier,
  fn?: SchemaModifier,
): Schema {
  if (typeof path === 'function') {
    fn = path;
    path = [];
  }

  if (isObjectSchema(schema)) {
    const result = { ...schema } as ObjectSchema;

    const properties = schema.properties;
    if (properties) {
      result.properties = Object.keys(properties).reduce(
        (acc, property) => {
          acc[property] = modifySchema(
            properties[property],
            path.concat(property),
            fn!,
          );
          return acc;
        },
        {} as Record<string, Schema>,
      );
    }

    if (schema.allOf) {
      result.allOf = schema.allOf.map((subschema) =>
        modifySchema(subschema, path, fn!),
      ) as ObjectSchema[];
    }

    if (schema.anyOf) {
      result.anyOf = schema.anyOf.map((subschema) =>
        modifySchema(subschema, path, fn!),
      ) as ObjectSchema[];
    }

    if (schema.oneOf) {
      result.oneOf = schema.oneOf.map((subschema) =>
        modifySchema(subschema, path, fn!),
      ) as ObjectSchema[];
    }

    if (schema.then) {
      result.then = modifySchema(schema.then, path, fn!) as ObjectSchema;
    }

    if (schema.else) {
      result.else = modifySchema(schema.else, path, fn!) as ObjectSchema;
    }

    return fn!(result, path);
  }

  if (schema.type === 'array') {
    return fn!(
      {
        ...schema,
        items: fn!(schema.items, path),
      },
      path,
    );
  }

  return fn!(schema, path);
}
