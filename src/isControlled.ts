/**
 * Whether a field shows the `value` of the app, for the fields that got
 * `defaultValue` later. Before that, `value={undefined}` was an empty field,
 * and apps use it for "no value yet". It still is, without a `defaultValue`.
 */
export function isControlled(props: {
  value?: unknown;
  defaultValue?: unknown;
}) {
  return (
    props.value !== undefined ||
    ('value' in props && props.defaultValue === undefined)
  );
}
