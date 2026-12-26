import styles from './Combobox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import { isComposingKey, isCopyOfKey } from './isComposingKey';
import { SearchInput } from './SearchInput';
import { searchText } from './searchText';
import { isDisabledField, useOnDisabled } from './useDisabledField';
import { RichText, useText } from './useText';
import { useThrottle } from './useThrottle';
import { useForkedRef } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface ComboboxProps extends Omit<
  ComponentPropsWithRef<'input'>,
  'value' | 'defaultValue' | 'onChange' | 'children'
> {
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

type SuggestionsFn = (
  searchValue: string,
  signal?: AbortSignal,
) => Promise<string[]> | string[];

function useComboboxSuggestions(
  searchValue: string,
  suggestions: ComboboxProps['suggestions'],
  active: boolean,
) {
  const isAsync = typeof suggestions === 'function';

  // The latest function is kept in a ref, so an inline function, which is
  // new on every render, does not start a new request each time.
  const latestFn = useRef<SuggestionsFn | null>(null);
  useEffect(() => {
    latestFn.current = typeof suggestions === 'function' ? suggestions : null;
  }, [suggestions]);

  const throttledSearchValue = useThrottle(searchValue, 100);
  const [result, setResult] = useState<{
    search: string;
    items: string[];
  }>({ search: '', items: [] });
  const [openedSearch, setOpenedSearch] = useState(searchValue);
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (active) {
      setOpenedSearch(searchValue);
      // Keep previous items while typing, but drop stale results when opening
      // again with different text (for example after picking cleared the field).
      if (result.search !== searchValue) {
        setResult({ search: searchValue, items: [] });
      }
    }
  }
  // When opening right after `value` changed while closed, do not let a
  // lagging throttled value from before the close trigger a stale fetch.
  const fetchSearch =
    active && openedSearch === searchValue ? searchValue : throttledSearchValue;

  useEffect(() => {
    if (!isAsync || !active) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    void (async () => {
      try {
        const next = (await latestFn.current?.(fetchSearch, signal)) ?? [];
        if (!signal.aborted) {
          setResult({ search: fetchSearch, items: next });
        }
      } catch {
        if (!signal.aborted) {
          setResult({ search: fetchSearch, items: [] });
        }
      }
    })();

    return () => controller.abort();
  }, [fetchSearch, isAsync, active]);

  // The suggestions made ready for search, once per list, not on every key.
  const searchable = useMemo(
    () =>
      isAsync
        ? []
        : suggestions.map((item) => ({ item, text: searchText(item) })),
    [isAsync, suggestions],
  );

  // A list is filtered right away, so a new list is shown at once. Accents
  // are ignored. A function gets the text as typed.
  // Each suggestion once, as two options with the same text would look the
  // same and share a key.
  if (!isAsync) {
    // Phones put a space after a word picked from the keyboard.
    const search = searchText(searchValue.trim());
    return unique(
      searchable
        .filter(({ text }) => text.includes(search))
        .map(({ item }) => item),
    );
  }
  return unique(result.items);
}

const unique = (items: string[]) => [...new Set(items)];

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
  onBlur,
  onFocus,
  onKeyDown,
  onKeyDownCapture,
  ref,
  ...props
}: ComboboxProps) {
  const t = useText();
  const inputRef = useRef<HTMLInputElement>(null);
  const forkedRef = useForkedRef(ref, inputRef);
  // Escape in the default input clears the text. That change must not open
  // the list again. Kept only for this key press.
  const escapeRef = useRef(false);
  // The last key press on the input. While it is handled, Ariakit sends a
  // copy of it to the marked suggestion.
  const inputKeyRef = useRef<globalThis.KeyboardEvent | null>(null);
  // A read-only or disabled field, also your own input in `children`, does
  // not open the list, so no suggestion can change its text.
  const childProps = (children?.props ?? {}) as {
    readOnly?: boolean;
    disabled?: boolean;
  };
  const locked = !!(
    props.readOnly ||
    props.disabled ||
    childProps.readOnly ||
    childProps.disabled
  );
  // Ariakit opens the list on click and typing. While there is nothing to
  // show, leave the list out and tell screen readers it is closed, instead
  // of showing an empty listbox. It shows up when suggestions arrive.
  const [open, setOpen] = useState(false);
  // The status for screen readers is there while the field has focus, and
  // gets its text when the list opens. A live region that shows up with its
  // text already in it is often not read.
  const [focused, setFocused] = useState(false);
  // A <fieldset> around the field can be disabled while the list is open.
  // The list is not a form field, so it is closed then, and a choice made
  // first is ignored.
  useOnDisabled(inputRef, open, () => setOpen(false));

  const matches = useComboboxSuggestions(value, suggestions, open && !locked);
  const shownMatches = matches.slice(0, maxShownSuggestions);
  const hiddenCount = matches.length - shownMatches.length;
  const moreText = t('combobox.more', { count: hiddenCount });

  const searchValue = value.trim().toLocaleLowerCase();
  // No create option for text that is already a suggestion.
  const showCreateOption =
    searchValue !== '' &&
    !matches.some((item) => item.toLocaleLowerCase() === searchValue);
  const hasOptions = !locked && (shownMatches.length > 0 || showCreateOption);

  return (
    <Ariakit.ComboboxProvider
      inputValue={value}
      open={open && !locked}
      setOpen={(next) => setOpen(next && !locked)}
      setInputValue={(nextValue: string) => {
        if (!isDisabledField(inputRef.current)) {
          onChange(nextValue);
        }
      }}
    >
      <Ariakit.Combobox
        {...props}
        ref={forkedRef}
        placeholder={placeholder}
        aria-expanded={open && hasOptions}
        // Before Ariakit sends its copy to the marked suggestion.
        onKeyDownCapture={(event: KeyboardEvent<HTMLInputElement>) => {
          inputKeyRef.current = event.nativeEvent;
          onKeyDownCapture?.(event);
        }}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (event.key === 'Escape') {
            escapeRef.current = true;
            setTimeout(() => {
              escapeRef.current = false;
            });
          }
          onKeyDown?.(event);
          // The first Escape only closes the list. Here, after the user's
          // handler, so a preventDefault() there keeps the list open.
          // Prevented, so neither SearchInput nor the browser clears the
          // text as well, and a Modal around the field stays open.
          if (
            event.key === 'Escape' &&
            open &&
            hasOptions &&
            !event.defaultPrevented &&
            !isComposingKey(event.nativeEvent)
          ) {
            event.preventDefault();
            setOpen(false);
          }
        }}
        showOnChange={() => !escapeRef.current}
        // Without the list, Ariakit does not see focus leave, so close it
        // here. Otherwise suggestions that arrive later open it again.
        onFocus={(event: FocusEvent<HTMLInputElement>) => {
          onFocus?.(event);
          setFocused(true);
        }}
        onBlur={(event: FocusEvent<HTMLInputElement>) => {
          onBlur?.(event);
          setFocused(false);
          if (!hasOptions) {
            setOpen(false);
          }
        }}
        render={
          children || <SearchInput label={label} hint={hint} error={error} />
        }
      />
      {hasOptions && (
        <Ariakit.ComboboxPopover
          // The anchor is the input. With the default input, place the list at
          // the box around it, so it lines up with the icon and clear button.
          getAnchorRect={
            children
              ? undefined
              : (anchor) =>
                  anchor?.parentElement?.getBoundingClientRect() ?? null
          }
          sameWidth
          // Fixed, so a parent with `overflow: hidden`, like a Card, does not
          // cut off the list. It stays next to the input in the DOM, so it
          // keeps the colors of a ThemeScope and stays inside a modal
          // <dialog>, which a portal to the body would not. The trade-off: a
          // parent with a `transform`, like the open phone sidebar or a
          // bottom sheet, holds fixed elements, so a parent with overflow
          // inside it can still cut off the list.
          fixed
          // The input closes the list on Escape (see its onKeyDown), so a
          // user's onKeyDown can stop it. Focus stays in the input.
          hideOnEscape={false}
          // With a suggestion marked, Ariakit sends a copy of each key to
          // it before the input gets the key. A copy of Escape must not go
          // on to a parent, like a menu that closes on Escape, as the input
          // handles the real one.
          onKeyDown={(event) => {
            if (
              event.key === 'Escape' &&
              isCopyOfKey(event.nativeEvent, inputKeyRef.current)
            ) {
              event.stopPropagation();
            }
          }}
          // The keys of an input method are not for the suggestions. Enter
          // picks a word there, and must not also choose one of them.
          onKeyDownCapture={(event) => {
            const inputKey = inputKeyRef.current;
            if (
              isCopyOfKey(event.nativeEvent, inputKey) &&
              isComposingKey(inputKey)
            ) {
              event.preventDefault();
            }
          }}
          className={styles.combobox}
          unmountOnHide
        >
          {shownMatches.map((item) => (
            <Ariakit.ComboboxItem
              key={item}
              value={item}
              className={styles.item}
            >
              {item}
            </Ariakit.ComboboxItem>
          ))}

          {/* Hidden here, as only options belong in a listbox. Screen
              readers get it from the status below. */}
          {hiddenCount > 0 && (
            <div className={styles.more} aria-hidden="true">
              {moreText}
            </div>
          )}

          {showCreateOption && (
            <Ariakit.ComboboxItem className={styles.item} value={value}>
              {renderCreateOption(value)}
            </Ariakit.ComboboxItem>
          )}
        </Ariakit.ComboboxPopover>
      )}
      {/* Only while the field has focus, so a row of fields has no extra
          element in it. Empty until the list opens, so screen readers read
          the text when it comes, and when the count changes. */}
      {focused && !locked && (
        <VisuallyHidden as="span" role="status">
          {open && hasOptions && hiddenCount > 0 ? moreText : null}
        </VisuallyHidden>
      )}
    </Ariakit.ComboboxProvider>
  );
}
