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
  filter?: (values: string[], searchValue: string) => string[];
  children?: ReactElement;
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

export function Combobox({
  value,
  onChange,
  suggestions,
  placeholder,
  filter = defaultFilter,
  children,
}: ComboboxProps) {
  const getSuggestions: SuggestionsFn = useMemo(() => {
    if (typeof suggestions === 'function') {
      return suggestions;
    }
    return (searchValue) => filter(suggestions, searchValue);
  }, [suggestions, filter]);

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
      <Ariakit.ComboboxPopover sameWidth className={styles.combobox}>
        {matches.map((item) => (
          <Ariakit.ComboboxItem key={item} value={item} className={styles.item}>
            {item}
          </Ariakit.ComboboxItem>
        ))}

        <Ariakit.ComboboxItem className={styles.item} value={value}>
          Use <span className="dmk-text-semibold">{value}</span>
        </Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
