import styles from './Combobox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  type ReactElement,
} from 'react';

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
  suggestions: SuggestionsFn,
) {
  const latestFn = useRef<SuggestionsFn | null>(null);

  useEffect(() => {
    latestFn.current = suggestions;
  }, [suggestions]);

  const throttledSearchValue = useThrottle(searchValue, 100);

  const query = useQuery(
    async (signal) => {
      return latestFn.current?.(throttledSearchValue, signal) ?? [];
    },
    [throttledSearchValue],
  );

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
  const getSuggestions: SuggestionsFn = useMemo(() => {
    if (typeof suggestions === 'function') {
      return suggestions;
    }
    return (searchValue) => defaultFilter(suggestions, searchValue);
  }, [suggestions]);

  const matches = useComboboxSuggestions(value, getSuggestions);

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
        {matches.map((item) => (
          <Ariakit.ComboboxItem key={item} value={item} className={styles.item}>
            {item}
          </Ariakit.ComboboxItem>
        ))}

        {value.trim() !== '' && (
          <Ariakit.ComboboxItem className={styles.item} value={value}>
            {renderCreateOption(value)}
          </Ariakit.ComboboxItem>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
