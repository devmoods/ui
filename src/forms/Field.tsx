import { memo, Suspense } from 'react';

import { useFormConfig } from './context';
import { type FieldProps, type Schema } from './types';
import { invariant } from './utils';

type Props<T extends Schema> = FieldProps<T>;

const _memo: <T>(component: T) => T = memo;

export const Field = _memo(function Field<T extends Schema>(props: Props<T>) {
  const { texts, resolveWidget, widgets } = useFormConfig();

  invariant(
    typeof props.name === 'string' && props.name.trim() !== '',
    `Rendered a <Field /> without a name`,
  );

  const Component = resolveWidget(props.schema, widgets);

  return (
    <Suspense fallback={<div />}>
      <Component {...props} texts={texts} />
    </Suspense>
  );
});
