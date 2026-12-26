import styles from './CommandPalette.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  memo,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IoIosSearch } from 'react-icons/io';

import { Backdrop } from './Backdrop';
import { isEmptyNode } from './isEmptyNode';
import { useModalStack } from './modalStack';
import { OverlayPortal } from './OverlayPortal';
import { searchText } from './searchText';
import { ThemeScopeContext } from './themeScopeContext';
import { useKeyboardInset } from './useKeyboardInset';
import {
  PortalPlaceContext,
  usePopupEscape,
  usePortalPlace,
} from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

export interface CommandPaletteItem {
  /** Unique in the palette. */
  id: string;
  /** The name of the command. The search matches this text. */
  label: string;
  description?: ReactNode;
  /** More words the search matches, like `['settings']` for "Preferences". */
  keywords?: readonly string[];
  icon?: ReactNode;
  /**
   * The keys of the command, like `⌘S`. Only shown: the palette does not
   * listen for them.
   */
  shortcut?: ReactNode;
  /** Shown, but can not be chosen. */
  disabled?: boolean;
  /**
   * Runs when the item is chosen, after the palette has closed and focus
   * is back where it was. It can move focus or open another popup.
   */
  onSelect?: () => void;
}

export interface CommandPaletteGroup {
  /** The heading above the items. Unique in the palette. */
  label: string;
  items: readonly CommandPaletteItem[];
}

export interface CommandPaletteProps extends Omit<
  ComponentProps<'div'>,
  'children' | 'onSelect' | 'title'
> {
  isOpen: boolean;
  /** Escape, a click outside and a chosen item call this. */
  onDismiss: () => void;
  /** Items, and groups of items with a heading, in the order shown. */
  items: readonly (CommandPaletteItem | CommandPaletteGroup)[];
  /** Runs for every chosen item, after the item's own `onSelect`. */
  onSelect?: (item: CommandPaletteItem) => void;
  /**
   * The search text. Give it with `onSearchChange` to search yourself, like
   * on a server, and pass the results as `items` with `filter={false}`.
   * The search is the app's: empty it when you open the palette, or set
   * the text to open it with.
   */
  search?: string;
  onSearchChange?: (search: string) => void;
  /**
   * Which items the search shows. By default an item is shown when its
   * label or keywords contain the text, without case and accents. A
   * function gets the text without spaces at the ends, and is not called
   * for an empty search. `false` shows `items` as they are.
   */
  filter?: false | ((item: CommandPaletteItem, search: string) => boolean);
  /** Results are on the way. Shown below the items. */
  loading?: boolean;
  placeholder?: string;
  /** Shown when no item matches. */
  emptyText?: ReactNode;
}

const isGroup = (
  entry: CommandPaletteItem | CommandPaletteGroup,
): entry is CommandPaletteGroup => 'items' in entry;

// Safari ends an input-method composition with a keydown whose isComposing
// is already false and only keyCode is 229.
const isComposingKey = (event: KeyboardEvent) =>
  // oxlint-disable-next-line typescript/no-deprecated
  event.isComposing || event.keyCode === 229;

function firstEnabled(
  entries: readonly (CommandPaletteItem | CommandPaletteGroup)[],
) {
  for (const entry of entries) {
    for (const item of isGroup(entry) ? entry.items : [entry]) {
      if (!item.disabled) {
        return item;
      }
    }
  }
  return undefined;
}

// Scrolls only the list so its default-active option is visible inside it,
// leaving page scroll and focus untouched.
function revealDefaultActive(list: HTMLElement) {
  const target = list.querySelector<HTMLElement>('[data-default-active]');
  // A resize can arrive after the options change, before effect cleanup.
  if (!target) {
    return;
  }
  const listRect = list.getBoundingClientRect();
  const itemRect = target.getBoundingClientRect();
  if (itemRect.top < listRect.top) {
    list.scrollTop += itemRect.top - listRect.top;
  } else if (itemRect.bottom > listRect.bottom) {
    list.scrollTop += Math.min(
      itemRect.bottom - listRect.bottom,
      itemRect.top - listRect.top,
    );
  }
}

/**
 * A search field with a list of commands, in a dialog near the top of the
 * screen. Arrow keys move in the list, Enter runs the command and Escape
 * closes it. The app opens it, for example from a button or with
 * `useHotkeys('mod+k', ...)`.
 */
export function CommandPalette({
  isOpen,
  onDismiss,
  items,
  onSelect,
  search: searchProp,
  onSearchChange,
  filter,
  loading = false,
  placeholder,
  emptyText,
  className,
  style,
  ref,
  ...props
}: CommandPaletteProps) {
  const t = useText();
  const themeScope = use(ThemeScopeContext);
  const place = usePortalPlace();
  const escape = usePopupEscape();
  const dialogRef = useRef<HTMLDivElement>(null);
  const stack = useModalStack(isOpen, dialogRef, place.finalFocus);
  const inputRef = useRef<HTMLInputElement>(null);
  // The height of the screen above the on-screen keyboard, so the list
  // ends above it.
  const keyboardInset = useKeyboardInset(true, isOpen);
  const forkedRef = useForkedRef(dialogRef, ref, keyboardInset.ref);

  // Each open starts fresh: empty search (unless the app gives one), first
  // item active. Counted when it opens, so the old list stays while it
  // fades out.
  const [opens, setOpens] = useState(0);
  const [wasOpen, setWasOpen] = useState(isOpen);
  const [ownSearch, setOwnSearch] = useState('');
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setOpens((count) => count + 1);
      setOwnSearch('');
    }
  }
  const search = searchProp ?? ownSearch;
  const setSearch = (value: string) => {
    setOwnSearch(value);
    onSearchChange?.(value);
  };

  // A chosen item runs once the palette has closed and Ariakit has given
  // focus back, so the item can move focus or open another popup. If the
  // app keeps the palette open, it runs at once.
  // The palette's onSelect is kept from when the item was chosen, as
  // onDismiss can change or remove it.
  const chosen = useRef<{
    item: CommandPaletteItem;
    onSelect: CommandPaletteProps['onSelect'];
  } | null>(null);
  const [choices, setChoices] = useState(0);
  const runChosen = () => {
    const choice = chosen.current;
    chosen.current = null;
    if (choice) {
      choice.item.onSelect?.();
      choice.onSelect?.(choice.item);
    }
  };
  const latest = useRef(runChosen);
  useSafeLayoutEffect(() => {
    latest.current = runChosen;
  });
  const [runLatest] = useState(() => () => latest.current());
  // Also when the app unmounts the palette in its onDismiss.
  useEffect(() => runLatest, [runLatest]);

  return (
    <>
      {place.needsMarker && <template ref={place.marker} />}
      {place.found && (
        <OverlayPortal value={place.root}>
          <Ariakit.Dialog
            lang={place.lang}
            data-mode={themeScope?.mode}
            aria-label={
              props['aria-labelledby'] ? undefined : t('commandPalette.label')
            }
            {...props}
            ref={forkedRef}
            open={isOpen}
            initialFocus={inputRef}
            onClose={(event) => {
              // Only `isOpen` closes it, like Modal.
              event.preventDefault();
              escape.onOpenChange(false);
              onDismiss();
            }}
            backdrop={<Backdrop isOpen={isOpen} className={styles.backdrop} />}
            modal
            // useHotkeys waits while it is open.
            data-dmk-modal=""
            {...stack}
            hideOnEscape={escape.hideOnEscape}
            className={cx(styles.dialog, themeScope?.className, className)}
            style={{
              ...themeScope?.style,
              ...keyboardInset.style,
              ...style,
            }}
          >
            {/* The place of this palette is not for popups inside it. */}
            <PortalPlaceContext value={null}>
              <RunChosen isOpen={isOpen} choices={choices} run={runLatest} />
              <WhileMounted>
                <Commands
                  key={opens}
                  isOpen={isOpen}
                  items={items}
                  search={search}
                  setSearch={setSearch}
                  filter={filter}
                  loading={loading}
                  placeholder={placeholder ?? t('commandPalette.placeholder')}
                  emptyText={emptyText ?? t('commandPalette.noResults')}
                  inputRef={inputRef}
                  onChoose={(item) => {
                    chosen.current = { item, onSelect };
                    setChoices((count) => count + 1);
                    onDismiss();
                  }}
                />
              </WhileMounted>
            </PortalPlaceContext>
          </Ariakit.Dialog>
        </OverlayPortal>
      )}
    </>
  );
}

// Runs the chosen item once Ariakit has closed the dialog too, after it
// gave focus back. Or at once, when the app keeps the palette open.
function RunChosen({
  isOpen,
  choices,
  run,
}: {
  isOpen: boolean;
  choices: number;
  run: () => void;
}) {
  const dialogOpen = Ariakit.useStoreState(Ariakit.useDialogContext(), 'open');
  useEffect(() => {
    if (isOpen === dialogOpen) {
      run();
    }
  }, [choices, isOpen, dialogOpen, run]);
  return null;
}

// Ariakit keeps a closed dialog in the page. The list is there only while
// it is open or fading out, so a long list costs nothing while closed.
function WhileMounted({ children }: { children: ReactNode }) {
  const mounted = Ariakit.useStoreState(Ariakit.useDialogContext(), 'mounted');
  return mounted ? children : null;
}

interface CommandsProps {
  isOpen: boolean;
  items: CommandPaletteProps['items'];
  search: string;
  setSearch: (search: string) => void;
  filter: CommandPaletteProps['filter'];
  loading: boolean;
  placeholder: string;
  emptyText: ReactNode;
  inputRef: RefObject<HTMLInputElement | null>;
  onChoose: (item: CommandPaletteItem) => void;
}

function Commands({
  isOpen,
  items,
  search,
  setSearch,
  filter,
  loading,
  placeholder,
  emptyText,
  inputRef,
  onChoose,
}: CommandsProps) {
  const t = useText();
  const usesOwnFilter = filter == null;
  // The text of each item made ready for search, once per list. Only the
  // palette's own filter reads it.
  const searchable = useMemo(() => {
    const texts = new Map<CommandPaletteItem, string>();
    if (!usesOwnFilter) {
      return texts;
    }
    for (const entry of items) {
      for (const item of isGroup(entry) ? entry.items : [entry]) {
        texts.set(
          item,
          searchText([item.label, ...(item.keywords ?? [])].join('\n')),
        );
      }
    }
    return texts;
  }, [items, usesOwnFilter]);

  const query = search.trim();
  // Made ready for search once, not for each item.
  const searchQuery = usesOwnFilter && query !== '' ? searchText(query) : '';
  const matches = (item: CommandPaletteItem) => {
    if (filter === false || query === '') {
      return true;
    }
    if (filter) {
      return filter(item, query);
    }
    return searchable.get(item)!.includes(searchQuery);
  };
  const shown: (CommandPaletteItem | CommandPaletteGroup)[] = [];

  for (const entry of items) {
    if (isGroup(entry)) {
      const groupItems = entry.items.filter(matches);
      if (groupItems.length > 0) {
        shown.push({ ...entry, items: groupItems });
      }
    } else if (matches(entry)) {
      shown.push(entry);
    }
  }

  const status = loading ? t('loading') : shown.length === 0 ? emptyText : null;

  const store = Ariakit.useComboboxStore({
    open: true,
    inputValue: search,
    setInputValue: setSearch,
    focusLoop: false,
    compositeElementInFocusOrder: false,
  });
  // Narrowed to a boolean so moving between options with virtualFocus on
  // does not re-render Commands or rerun the filter.
  const usesDefaultActive = Ariakit.useStoreState(
    store,
    (state) => !state.virtualFocus && state.activeId == null,
  );
  const [inputFocused, setInputFocused] = useState(false);
  // On touch Safari Ariakit turns virtualFocus off and keeps activeId empty
  // while the search field has focus. Visually mark the first enabled result
  // that Enter will run without setting activeId.
  const defaultActiveItem =
    usesDefaultActive && inputFocused ? firstEnabled(shown) : undefined;
  const defaultActiveId = defaultActiveItem?.id;
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the default-active option visible when the search field regains
  // focus, filtering changes the top match, or the keyboard shrinks the
  // list, without interfering with manual scrolling.
  useEffect(() => {
    if (!isOpen || defaultActiveId == null) {
      return;
    }
    const list = listRef.current!;
    revealDefaultActive(list);
    let previousHeight = list.clientHeight;
    const observer = new ResizeObserver(() => {
      const nextHeight = list.clientHeight;
      if (nextHeight < previousHeight) {
        revealDefaultActive(list);
      }
      previousHeight = nextHeight;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [isOpen, defaultActiveId]);

  // Ariakit passes Enter on to the active item as a new key press, which
  // no longer says that an input method is composing text. Enter that picks
  // a candidate must not also run the item.
  const composing = useRef(false);

  // The same function on every render, so typing only renders the items that
  // change (see Item). It calls the newest `onChoose`.
  const latestOnChoose = useRef(onChoose);
  useSafeLayoutEffect(() => {
    latestOnChoose.current = onChoose;
  });
  const [chooseItem] = useState(
    () => (item: CommandPaletteItem) => latestOnChoose.current(item),
  );

  const renderItem = (item: CommandPaletteItem) => (
    <Item
      // Apart from the keys of groups, which are in the same list.
      key={`item-${item.id}`}
      item={item}
      defaultActive={item === defaultActiveItem}
      onChoose={chooseItem}
      composing={composing}
    />
  );

  return (
    <Ariakit.ComboboxProvider store={store}>
      <div className={styles.field}>
        <IoIosSearch className={styles.searchIcon} aria-hidden />
        <Ariakit.Combobox
          ref={inputRef}
          className={styles.input}
          placeholder={placeholder}
          aria-label={placeholder}
          // The first item is active, so Enter runs it.
          autoSelect="always"
          // Not part of a form the palette is rendered in.
          form=""
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          onKeyDownCapture={(event) => {
            composing.current = isComposingKey(event.nativeEvent);
          }}
          onKeyDown={(event) => {
            // On touch Safari Ariakit turns virtualFocus off and leaves
            // activeId empty while the search field has focus, so Enter
            // would otherwise do nothing. Run the first enabled result.
            if (
              event.key === 'Enter' &&
              !event.defaultPrevented &&
              !isComposingKey(event.nativeEvent) &&
              !store.getState().virtualFocus &&
              store.getState().activeId == null
            ) {
              const first = firstEnabled(shown);
              if (first) {
                event.preventDefault();
                onChoose(first);
              }
            }
          }}
        />
        {/* Shown on phones and touch devices, and for screen readers in place
            of Ariakit's own, which is in English. */}
        <Ariakit.DialogDismiss className={styles.dismiss}>
          {t('close')}
        </Ariakit.DialogDismiss>
      </div>
      <KeepActive isOpen={isOpen} inputRef={inputRef} />
      <Ariakit.ComboboxList
        ref={listRef}
        alwaysVisible
        className={styles.list}
        aria-busy={loading || undefined}
      >
        {shown.map((entry) =>
          isGroup(entry) ? (
            <Ariakit.ComboboxGroup
              key={`group-${entry.label}`}
              className={styles.group}
            >
              <Ariakit.ComboboxGroupLabel className={styles.groupLabel}>
                {entry.label}
              </Ariakit.ComboboxGroupLabel>
              {entry.items.map(renderItem)}
            </Ariakit.ComboboxGroup>
          ) : (
            renderItem(entry)
          ),
        )}
      </Ariakit.ComboboxList>
      {/* Read by screen readers when it changes. */}
      <div role="status" className={cx(status != null && styles.status)}>
        {status}
      </div>
    </Ariakit.ComboboxProvider>
  );
}

// When the active item is gone or disabled, like after new results from a
// server, the first enabled item is active, so Enter runs it. Ariakit only
// does this as the user types. An item the user moved to stays active.
// Checked against the items Ariakit has in the list, in their order.
function KeepActive({
  isOpen,
  inputRef,
}: {
  isOpen: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const store = Ariakit.useComboboxContext()!;
  const virtualFocus = Ariakit.useStoreState(store, 'virtualFocus');
  const renderedItems = Ariakit.useStoreState(store, 'renderedItems');
  const activeId = Ariakit.useStoreState(store, 'activeId');
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const active = renderedItems.find((entry) => entry.id === activeId);
    if (!virtualFocus) {
      // On touch Safari Ariakit turns virtualFocus off and keeps activeId
      // null while the search field has focus. Setting an active item here
      // would make Composite's key proxy move DOM focus to that item on
      // Backspace, closing the on-screen keyboard.
      if (activeId != null && (!active || active.disabled)) {
        store.setActiveId(null);
        const input = inputRef.current!;
        const doc = input.ownerDocument;
        const focused = doc.activeElement;
        if (focused === doc.body || focused === active?.element) {
          input.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (!active || active.disabled) {
      store.setActiveId(store.first());
    }
  }, [isOpen, store, virtualFocus, renderedItems, activeId, inputRef]);
  return null;
}

// An item that stays in the list does not render again when the search
// changes. With many commands that saves most of the work for each letter. It
// needs the same props as before, so `item` must be the same object: an app
// that makes new objects for each letter renders them all.
const Item = memo(function Item({
  item,
  defaultActive,
  onChoose,
  composing,
}: {
  item: CommandPaletteItem;
  defaultActive: boolean;
  onChoose: (item: CommandPaletteItem) => void;
  composing: RefObject<boolean>;
}) {
  const store = Ariakit.useComboboxContext()!;
  const id = useId();
  const describedBy = [
    !isEmptyNode(item.description) && `${id}-description`,
    item.shortcut != null && `${id}-shortcut`,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <Ariakit.ComboboxItem
      className={styles.item}
      disabled={item.disabled}
      data-default-active={defaultActive || undefined}
      setValueOnClick={false}
      hideOnClick={false}
      // Only with virtualFocus and a pointer that can hover. On touch
      // devices Safari sends mousemove before click, which would activate
      // the item or pull focus when virtualFocus is off.
      focusOnHover={(event) => {
        if (!store.getState().virtualFocus) {
          return false;
        }
        return event.currentTarget.ownerDocument.defaultView!.matchMedia(
          '(hover: hover)',
        ).matches;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && composing.current) {
          event.preventDefault();
        }
      }}
      aria-describedby={describedBy || undefined}
      // Ariakit does not click a disabled item.
      onClick={() => onChoose(item)}
    >
      {!isEmptyNode(item.icon) && (
        <span className={styles.icon} aria-hidden>
          {item.icon}
        </span>
      )}
      <span className={styles.text}>
        {item.label}
        {!isEmptyNode(item.description) && (
          // Read once as a description, apart from the name.
          <span
            aria-hidden
            id={`${id}-description`}
            className={styles.description}
          >
            {item.description}
          </span>
        )}
      </span>
      {item.shortcut != null && (
        // Read as a description, so the name is only the label.
        <kbd aria-hidden id={`${id}-shortcut`} className={styles.shortcut}>
          {item.shortcut}
        </kbd>
      )}
    </Ariakit.ComboboxItem>
  );
});
