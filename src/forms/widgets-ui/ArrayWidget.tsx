import { Button, Stack } from '../../index.js';
import { ArrayField, type ArrayFieldProps, Field } from '../index.js';

export interface ArrayWidgetProps
  extends Omit<
    ArrayFieldProps,
    'renderItem' | 'renderAddButton' | 'renderContainer'
  > {}

const renderItem: ArrayFieldProps['renderItem'] = ({
  fields,
  onRemove,
  texts,
  path,
}) => {
  return (
    <div data-bitiforms-array-item data-field-path={path}>
      {Object.keys(fields).map((field) => (
        <Field key={field} {...fields[field]} />
      ))}

      <Button
        className="dmk-margin-top-m"
        variant="outlined"
        intent="danger"
        type="button"
        onClick={onRemove}
        data-bitiforms-array-remove-button
      >
        {(texts || {})['arrayfield.remove'] ?? 'Remove'}
      </Button>
    </div>
  );
};

export const renderAddButton: ArrayFieldProps['renderAddButton'] = ({
  disabled,
  onClick,
  texts,
}) => (
  <Stack
    as="footer"
    horizontal
    alignItems="center"
    className="dmk-margin-top-l"
    data-bitiforms-array-add-button
  >
    {!disabled && (
      <Button variant="outlined" onClick={onClick}>
        {(texts || {})['arrayfield.add'] ?? 'Add'}
      </Button>
    )}
  </Stack>
);

const renderContainer: ArrayFieldProps['renderContainer'] = ({
  schema,
  id,
  name,
  children,
  errors,
  itemCount,
}) => {
  return (
    <div data-bitiforms-array-field={name}>
      {schema.title && (
        <h3 id={`${id}_title`} className="dmk-text-title2 dmk-margin-bottom-s">
          {schema.title}{' '}
          <span data-bitiforms-array-item-count>({itemCount})</span>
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
