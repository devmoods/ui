import { ArrayField, type ArrayFieldProps, Field } from '..';

export interface ArrayWidgetProps
  extends Omit<
    ArrayFieldProps,
    'renderItem' | 'renderAddButton' | 'renderContainer'
  > {}

const renderItem: ArrayFieldProps['renderItem'] = ({
  fields,
  onRemove,
  texts,
}) => {
  return (
    <div>
      {Object.keys(fields).map((field) => (
        <Field key={field} {...fields[field]} />
      ))}

      <button type="button" data-bitiforms-array-item-remove onClick={onRemove}>
        {/* v8 ignore next 1 */}
        {(texts || {})['arrayfield.remove']}
      </button>
    </div>
  );
};

export const renderAddButton: ArrayFieldProps['renderAddButton'] = ({
  disabled,
  itemCount,
  onClick,
}) => (
  <div data-bitiforms-array-toolbar>
    {!disabled && (
      <button type="button" data-bitiforms-array-toolbar-add onClick={onClick}>
        Add
      </button>
    )}
    <small data-bitiforms-array-toolbar-total>{itemCount} items added</small>
  </div>
);

const renderContainer: ArrayFieldProps['renderContainer'] = ({
  schema,
  id,
  name,
  children,
  errors,
}) => {
  return (
    <div data-bitiforms-array-field={name}>
      {schema.title && (
        <h3 id={`${id}_title`} className="dmk-text-title2 dmk-margin-bottom-s">
          {schema.title}
        </h3>
      )}

      {schema.description && (
        <div id={`${id}_description`}>{schema.description}</div>
      )}

      {errors && <div>{errors}</div>}

      {children}
    </div>
  );
};

export function ArrayWidget(props: ArrayWidgetProps) {
  return (
    <ArrayField
      {...props}
      renderItem={renderItem}
      renderAddButton={renderAddButton}
      renderContainer={renderContainer}
    />
  );
}
