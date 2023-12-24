// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { startTransition, useMemo, type ReactElement } from 'react';

import styles from './Combobox.module.scss';
import { SearchInput } from './SearchInput';

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  suggestions: string[];
  filter?: (values: string[], searchValue: string) => string[];
  children?: ReactElement;
  adjustPopoverWidthPixels?: number;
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
  placeholder,
  filter = defaultFilter,
  children = <SearchInput />,
  adjustPopoverWidthPixels = 32,
}: ComboboxProps) {
  const matches = useMemo(
    () => filter(suggestions, value),
    [filter, suggestions, value],
  );

  return (
    <Ariakit.ComboboxProvider
      value={value}
      setValue={(nextValue: string) =>
        startTransition(() => onChange(nextValue))
      }
    >
      <Ariakit.Combobox placeholder={placeholder} render={children} />
      <Ariakit.ComboboxPopover
        sameWidth
        className={styles.combobox}
        style={{
          ['--combobox-popover-width-adjust' as any]: `${adjustPopoverWidthPixels}px`,
          ['--input-padding' as any]:
            adjustPopoverWidthPixels === 0 ? '0px' : undefined,
        }}
      >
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
          <Ariakit.ComboboxItem className={styles.item} value={value}>
            Use <span className="dmk-text-semibold">{value}</span>
          </Ariakit.ComboboxItem>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
