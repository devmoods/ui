import styles from './SearchInput.module.scss';

import {
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEventHandler,
  useRef,
  useState,
} from 'react';
import { IoIosClose, IoIosSearch } from 'react-icons/io';

import { Input } from './Input';
import { isComposingKey } from './isComposingKey';
import { useFormReset } from './useFormReset';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { useForkedRef } from './utils';

export interface SearchInputProps extends ComponentProps<typeof Input> {
  value?: string;
}

/**
 * `<Search />` is an enhanced `<Input />` that adds a Search icon and
 * a clearing mechanism to quickly remove the query like native
 * search inputs do.
 */
export function SearchInput({
  value,
  ref,
  wrapperRef,
  startAdornment = (
    <IoIosSearch size={24} style={{ display: 'block' }} aria-hidden />
  ),
  endAdornment,
  ...props
}: SearchInputProps) {
  const t = useText();
  const internalRef = useRef<HTMLInputElement | undefined>(undefined);
  const forkedRef = useForkedRef(ref, internalRef);

  // Without `value`, the field keeps its own text. Follow it, so the clear
  // button shows when there is something to clear.
  // `null` from JavaScript counts as no value, as before.
  const isControlled = value != null;
  const [hasText, setHasText] = useState(
    () => `${props.defaultValue ?? ''}`.length > 0,
  );
  // Text typed or filled in while the page loaded, before React was there.
  useSafeLayoutEffect(() => {
    setHasText(!!internalRef.current?.value);
  }, []);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    setHasText(e.currentTarget.value.length > 0);
    props.onChange?.(e);
  };
  useFormReset(
    internalRef,
    (input) => setHasText(input.value.length > 0),
    !isControlled,
  );

  const onClear = () => {
    const element = internalRef.current;
    if (!element) {
      return;
    }
    // Look up the setter on the element's own prototype so clearing works
    // for multiline <textarea> and cross-realm elements too.
    const nativeValueSetter = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(element),
      'value',
    )?.set;

    nativeValueSetter?.call(element, '');

    const inputEvent = new Event('input', { bubbles: true });
    element.dispatchEvent(inputEvent);
  };

  const onClearClick = () => {
    onClear();
    internalRef.current?.focus();
  };

  // Escape clears the text. It is then used, so it is prevented, and a
  // Modal around the field stays open. With no text, it is left to others.
  const onKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
    props.onKeyDown?.(e);
    if (
      e.key === 'Escape' &&
      !isComposingKey(e.nativeEvent) &&
      !e.defaultPrevented &&
      !props.readOnly &&
      !props.disabled &&
      e.currentTarget.value !== ''
    ) {
      e.preventDefault();
      onClear();
    }
  };

  // A read-only field can not be cleared.
  const isClearButtonVisible =
    (isControlled ? value.length > 0 : hasText) && !props.readOnly;

  return (
    <Input
      ref={forkedRef}
      wrapperRef={wrapperRef}
      {...props}
      type="search"
      onKeyDown={onKeyDown}
      onChange={onChange}
      // React warns about `null` on an input, so pass no value instead.
      value={isControlled ? value : undefined}
      startAdornment={startAdornment}
      // The user's adornment goes after the clear button, at the end.
      endAdornment={
        <span className={styles.end}>
          <button
            type="button"
            className={styles.clear}
            onClick={onClearClick}
            disabled={props.disabled}
            aria-label={t('searchInput.clear')}
            style={{
              visibility: isClearButtonVisible ? undefined : 'hidden',
            }}
          >
            <IoIosClose size={32} style={{ opacity: 0.75 }} aria-hidden />
          </button>
          {endAdornment}
        </span>
      }
    />
  );
}
