import styles from './SearchInput.module.scss';

import { type ComponentProps, useRef, type KeyboardEventHandler } from 'react';
import { IoIosClose, IoIosSearch } from 'react-icons/io';

import { Input } from './Input';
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
  ...props
}: SearchInputProps) {
  const t = useText();
  const internalRef = useRef<HTMLInputElement | undefined>(undefined);
  const forkedRef = useForkedRef(ref, internalRef);

  const onClear = () => {
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    )?.set;

    nativeInputValueSetter?.call(internalRef.current, '');

    const inputEvent = new Event('input', { bubbles: true });
    internalRef.current?.dispatchEvent(inputEvent);
  };

  const onClearClick = () => {
    onClear();
    internalRef.current?.focus();
  };

  const onKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
    props.onKeyDown?.(e);
    if (
      e.key === 'Escape' &&
      !e.defaultPrevented &&
      !props.readOnly &&
      !props.disabled
    ) {
      onClear();
    }
  };

  // A read-only field can not be cleared.
  const isClearButtonVisible = (value ?? '').length > 0 && !props.readOnly;

  return (
    <Input
      ref={forkedRef}
      wrapperRef={wrapperRef}
      {...props}
      type="search"
      onKeyDown={onKeyDown}
      value={value}
      startAdornment={startAdornment}
      endAdornment={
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
      }
    />
  );
}
