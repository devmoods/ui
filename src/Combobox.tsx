import * as Ariakit from '@ariakit/react';
import { startTransition, useMemo } from 'react';

import styles from './Combobox.module.scss';
import { SearchInput } from './SearchInput';
import { cx } from './utils';

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  filter?: (values: string[], searchValue: string) => string[];
}

const defaultFilter = (values: string[], searchValue: string) => {
  return values.filter((x) =>
    x.toLocaleLowerCase().includes(searchValue.toLocaleLowerCase()),
  );
};

export function Combobox({
  value,
  onChange,
  suggestions,
  filter = defaultFilter,
}: ComboboxProps) {
  const matches = useMemo(
    () => filter(suggestions, value),
    [filter, suggestions, value],
  );

  return (
    <Ariakit.ComboboxProvider
      value={value}
      setValue={(nextValue) => startTransition(() => onChange(nextValue))}
    >
      <Ariakit.Combobox render={<SearchInput />} />
      <Ariakit.ComboboxPopover sameWidth className={styles.combobox}>
        {matches.length > 0 ? (
          matches.map((item) => (
            <Ariakit.ComboboxItem
              key={item}
              value={item}
              className={styles.item}
            >
              {item}
            </Ariakit.ComboboxItem>
          ))
        ) : (
          <div className={cx(styles.item, 'dmk-text-semibold')}>No results</div>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
