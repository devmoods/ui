import { type RefObject, useEffect, useEffectEvent } from 'react';

/**
 * Whether a field is disabled, also by a disabled `<fieldset>` around it.
 * The `disabled` prop alone does not say that.
 */
export const isDisabledField = (field: Element | null | undefined) =>
  !!field?.matches(':disabled');

/**
 * Calls `onDisabled` when `fieldRef` turns disabled while `enabled` is
 * true, like when a `<fieldset>` around it is disabled. There is no event
 * for that, so it watches the `disabled` attributes of the page. Use it
 * while a popup is open, to close it.
 */
export function useOnDisabled(
  fieldRef: RefObject<Element | null>,
  enabled: boolean,
  onDisabled: () => void,
) {
  const handleDisabled = useEffectEvent(onDisabled);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const field = fieldRef.current;
    /* v8 ignore next 3 -- a custom input of a Combobox may drop the ref */
    if (!field) {
      return;
    }
    const check = () => {
      if (isDisabledField(field)) {
        handleDisabled();
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(field.getRootNode(), {
      attributes: true,
      attributeFilter: ['disabled'],
      subtree: true,
    });
    return () => observer.disconnect();
  }, [fieldRef, enabled]);
}
