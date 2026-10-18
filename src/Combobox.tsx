import styles from './Combobox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { startTransition, useEffect, useRef, type ReactElement } from 'react';

import { SearchInput } from './SearchInput';
import { useQuery } from './useQuery';
import { useThrottle } from './useThrottle';

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  suggestions: string[] | ((searchValue: string) => Promise<string[]>);
  children?: ReactElement;
  renderCreateOption?: (value: string) => ReactElement;
}

// Rendering thousands of options makes every keystroke slow. The user can
// type to narrow the list instead.
const maxShownSuggestions = 50;

const defaultFilter = (values: string[], searchValue: string) => {
  return values.filter((x) =>
    x.toLocaleLowerCase().includes(searchValue.toLocaleLowerCase()),
  );
};

type SuggestionsFn = (
  searchValue: string,
  signal?: AbortSignal,
) => Promise<string[]> | string[];

function useComboboxSuggestions(
  searchValue: string,
  suggestions: ComboboxProps['suggestions'],
) {
  const isAsync = typeof suggestions === 'function';

  // The latest function is kept in a ref, so an inline function, which is
  // new on every render, does not start a new request each time.
  const latestFn = useRef<SuggestionsFn | null>(null);
  useEffect(() => {
    latestFn.current = typeof suggestions === 'function' ? suggestions : null;
  }, [suggestions]);

  const throttledSearchValue = useThrottle(searchValue, 100);

  const query = useQuery(
    async (signal) => {
      return latestFn.current?.(throttledSearchValue, signal) ?? [];
    },
    [throttledSearchValue, isAsync],
  );

  // A list is filtered right away, so a new list is shown at once.
  if (!isAsync) {
    return defaultFilter(suggestions, searchValue);
  }
  return query.data ?? [];
}

const defaultRenderCreateOption = (value: string) => (
  <>
    Use <span className="dmk-text-semibold">{value}</span>
  </>
);

export function Combobox({
  value,
  onChange,
  suggestions,
  placeholder,
  children,
  renderCreateOption = defaultRenderCreateOption,
}: ComboboxProps) {
  const matches = useComboboxSuggestions(value, suggestions);
  const shownMatches = matches.slice(0, maxShownSuggestions);
  const hiddenCount = matches.length - shownMatches.length;

  return (
    <Ariakit.ComboboxProvider
      value={value}
      setValue={(nextValue: string) =>
        startTransition(() => onChange(nextValue))
      }
    >
      <Ariakit.Combobox
        placeholder={placeholder}
        render={
          children ||
          (({ ref, ...props }) => <SearchInput wrapperRef={ref} {...props} />)
        }
      />
      <Ariakit.ComboboxPopover
        sameWidth
        className={styles.combobox}
        unmountOnHide
      >
        {shownMatches.map((item) => (
          <Ariakit.ComboboxItem key={item} value={item} className={styles.item}>
            {item}
          </Ariakit.ComboboxItem>
        ))}

        {hiddenCount > 0 && (
          <div className={styles.more} aria-hidden="true">
            {hiddenCount} more. Type to narrow the list.
          </div>
        )}

        {value.trim() !== '' && (
          <Ariakit.ComboboxItem className={styles.item} value={value}>
            {renderCreateOption(value)}
          </Ariakit.ComboboxItem>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
