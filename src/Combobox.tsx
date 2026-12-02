import styles from './Combobox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  startTransition,
  useEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';

import { SearchInput } from './SearchInput';
import { useQuery } from './useQuery';
import { RichText, useText } from './useText';
import { useThrottle } from './useThrottle';

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Label, hint and error of the default input. With `children`, set them on your own input. */
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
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
  <RichText
    id="combobox.create"
    values={{ value: <span className="dmk-text-semibold">{value}</span> }}
  />
);

export function Combobox({
  value,
  onChange,
  suggestions,
  placeholder,
  label,
  hint,
  error,
  children,
  renderCreateOption = defaultRenderCreateOption,
}: ComboboxProps) {
  const t = useText();
  const matches = useComboboxSuggestions(value, suggestions);
  const shownMatches = matches.slice(0, maxShownSuggestions);
  const hiddenCount = matches.length - shownMatches.length;

  return (
    <Ariakit.ComboboxProvider
      inputValue={value}
      setInputValue={(nextValue: string) =>
        startTransition(() => onChange(nextValue))
      }
    >
      <Ariakit.Combobox
        placeholder={placeholder}
        render={
          children ||
          (({ ref, ...props }) => (
            <SearchInput
              wrapperRef={ref}
              label={label}
              hint={hint}
              error={error}
              {...props}
            />
          ))
        }
      />
      <Ariakit.ComboboxPopover
        // The anchor is the whole field. Place the list at the input box, not
        // at the label above it or the error below it.
        getAnchorRect={(anchor) =>
          anchor
            ?.querySelector('input')
            ?.parentElement?.getBoundingClientRect() ?? null
        }
        sameWidth
        // The first Escape only closes the list. Prevent the default, so
        // neither SearchInput nor the browser clears the text as well.
        hideOnEscape={(event) => {
          event.preventDefault();
          return true;
        }}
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
            {t('combobox.more', { count: hiddenCount })}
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
