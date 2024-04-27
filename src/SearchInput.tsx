import {
  type ComponentProps,
  forwardRef,
  useRef,
  type KeyboardEventHandler,
} from 'react';
import { IoIosClose, IoIosSearch } from 'react-icons/io';

import { Input } from './Input';
import { useForkedRef } from './utils';

export interface SearchInputProps extends ComponentProps<typeof Input> {
  value?: string;
}

/**
 * `<Search />` is an enhanced `<Input />` that adds a Search icon and
 * a clearing mechanism to quickly remove the query like native
 * search inputs do.
 */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput({ value, ...props }, forwardedRef) {
    const internalRef = useRef<HTMLInputElement | undefined>(undefined);
    const ref = useForkedRef(forwardedRef, internalRef);

    const onClear = () => {
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;

      nativeInputValueSetter?.call(internalRef.current, '');

      const inputEvent = new Event('input', { bubbles: true });
      internalRef.current?.dispatchEvent(inputEvent);
    };

    const onKeyDown: KeyboardEventHandler<HTMLInputElement> = (e) => {
      if (e.key === 'Escape') {
        onClear();
      }
      props.onKeyDown?.(e);
    };

    const isClearButtonVisible = (value ?? '').length > 0;

    return (
      <Input
        ref={ref}
        {...props}
        type="search"
        onKeyDown={onKeyDown}
        value={value}
        startAdornment={<IoIosSearch size={24} style={{ marginTop: 6 }} />}
        endAdornment={
          <button
            type="button"
            onClick={onClear}
            tabIndex={-1}
            style={{
              marginTop: 6,
              opacity: isClearButtonVisible ? 1 : 0,
              pointerEvents: isClearButtonVisible ? undefined : 'none',
            }}
          >
            <IoIosClose size={32} style={{ opacity: 0.75 }} />
          </button>
        }
      />
    );
  },
);
