import {
  memo,
  useCallback,
  useState,
  type MouseEventHandler,
  type ReactNode,
} from 'react';

import { useRevealErrors, useUpdateValues, type Texts } from './context';
import { joinErrors } from './errors';
import {
  populateValues,
  resolveSchema,
  type JsonPointerOrString,
} from './jsonschema';
import {
  type ArraySchema,
  type ArraySchemaValue,
  type Errors,
  type FieldChangeEvent,
  type FieldProps,
  type NumberSchema,
  type ObjectSchema,
  type Schema,
  type SchemaValueType,
  assertIsObjectSchema,
} from './types';
import { createGuid, last, orderProperties } from './utils';

type RenderCallback<T> = (props: T) => ReactNode;

export interface RenderItemProps {
  id: number | string;
  path: JsonPointerOrString;
  index: number;
  fields: { [key: string]: FieldProps<Schema, any> };
  onRemove: () => void;
  texts?: Texts;
}

interface BaseArrayFieldProps extends Omit<
  FieldProps<ArraySchema<ObjectSchema>>,
  'value'
> {
  value: Array<{ _id: number } & SchemaValueType<ObjectSchema>>;
  renderItem: RenderCallback<RenderItemProps>;
  renderAddButton: RenderCallback<AddButtonProps>;
  renderContainer: RenderCallback<ArrayFieldContainerProps>;
}

export interface ArrayFieldProps extends BaseArrayFieldProps {}

export interface AddButtonProps {
  onClick: MouseEventHandler;
  itemCount: number;
  disabled?: boolean;
  texts?: Texts;
}

export interface ArrayFieldContainerProps {
  children: ReactNode;
  name: string;
  id: string;
  errors: string | null;
  schema: BaseArrayFieldProps['schema'];
  texts?: Texts;
  itemCount: number;
}

const findByItemId = <T extends { _id: number }, U>(
  collection: T[],
  id: number,
  defaultValue: U,
  /* v8 ignore next 1 */
): any => (collection || []).find((item) => item._id === id) || defaultValue;

export function ArrayField({
  id,
  name,
  path,
  value,
  schema,
  errors,
  disabled,
  texts,
  renderAddButton,
  renderItem,
  renderContainer,
}: BaseArrayFieldProps) {
  const [nextItemId] = useState(() => createGuid(last(value)?._id));
  const updateValues =
    useUpdateValues<NonNullable<ArraySchemaValue<ObjectSchema>>>(path);

  const handleAddItem = useCallback(() => {
    updateValues((values) => {
      return values.concat({
        _id: nextItemId(),
        ...(populateValues(
          resolveSchema(schema.items, {}),
          {},
        ) as ArraySchemaValue<ObjectSchema>),
      });
    });
  }, [nextItemId, schema.items, updateValues]);

  const handleRemoveItem = useCallback(
    (itemId: number) => {
      updateValues((values) => {
        return values.filter((item) => item._id !== itemId);
      });
    },
    [updateValues],
  );

  const handleItemFieldChange = useCallback(
    (itemId: number, e: FieldChangeEvent) => {
      updateValues((values) => {
        return values.map((item) => {
          if (item._id === itemId) {
            const updatedValue = {
              ...item,
              [e.target.name]: e.target.value,
            };

            return populateValues(
              resolveSchema(schema.items, updatedValue),
              updatedValue,
            ) as SchemaValueType<ObjectSchema<{ _id: NumberSchema }>>;
          }

          return item;
        });
      });
    },
    [updateValues, schema.items],
  );

  const revealErrors = useRevealErrors();

  assertIsObjectSchema(schema.items);

  const showGeneralError = !!(
    revealErrors.value &&
    errors &&
    errors.all.length > 0
  );

  const itemCount = value.length;

  const children = (
    <>
      {value.map((item, index) => (
        <ArrayFieldItemProxy
          key={item._id}
          id={item._id}
          path={`${path}/${index}`}
          parentId={id}
          parentName={name}
          item={item}
          onFieldChange={handleItemFieldChange}
          render={renderItem}
          index={index}
          onRemove={handleRemoveItem}
          schema={schema.items}
          errors={errors}
          texts={texts}
        />
      ))}

      {renderAddButton({
        disabled,
        onClick: handleAddItem,
        itemCount,
        texts,
      })}
    </>
  );

  return (
    <>
      {renderContainer({
        schema,
        name,
        id,
        children,
        errors: showGeneralError ? joinErrors(errors.all, texts) : null,
        itemCount,
        texts,
      })}
    </>
  );
}

export interface ArrayFieldItemProps {
  path: string;
  parentId: number | string;
  parentName: string;
  onRemove: (itemId: number) => void;
  render: RenderCallback<RenderItemProps>;
  index: number;
  texts?: Texts;
  id: number;
  item: ArrayFieldProps['value'][0];
  schema: ArrayFieldProps['schema']['items'];
  errors: ArrayFieldProps['errors'];
  onFieldChange: (id: number, e: FieldChangeEvent) => void;
}

const ArrayFieldItemProxy = memo(function ArrayFieldItemProxy({
  parentId,
  parentName,
  path,
  render,
  id: itemId,
  index,
  texts,
  onRemove,
  item: value,
  schema: baseSchema,
  onFieldChange,
  errors,
}: ArrayFieldItemProps) {
  const itemSchema = resolveSchema(baseSchema, value) as ObjectSchema;
  /* v8 ignore next 1 */
  const itemProperties = itemSchema.properties || {};

  const subFieldKeys = orderProperties(
    Object.keys(itemProperties),
    /* v8 ignore next 1 */
    baseSchema.$bitiforms?.propertyOrder,
  );

  const subFieldErrors: Errors<ObjectSchema> = findByItemId(
    errors.items as any,
    itemId,
    {},
  );

  const fields = subFieldKeys.reduce<{ [key: string]: FieldProps<Schema> }>(
    (subFields, subKey) => {
      subFields[subKey] = {
        path: `${path}/${subKey}`,
        schema: itemProperties[subKey],
        id: `${parentId}__${subKey}__${itemId}`,
        name: `${parentName}__${subKey}__${itemId}`,
        onChange: (e) => {
          return onFieldChange(itemId, {
            target: {
              name: subKey,
              value: e.target.value,
            },
          });
        },
        value: value[subKey],
        errors: subFieldErrors[subKey],
        texts,
      };

      return subFields;
    },
    {},
  );

  const handleRemove = () => {
    onRemove(itemId);
  };

  return (
    <>
      {render?.({
        fields,
        index,
        id: itemId,
        path,
        onRemove: handleRemove,
        texts,
      })}
    </>
  );
});
