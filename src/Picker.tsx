import styles from './Picker.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type FocusEvent,
  type FocusEventHandler,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type UIEvent,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { HiCheck, HiChevronUpDown, HiXMark } from 'react-icons/hi2';

import { Backdrop } from './Backdrop';
import { Button } from './Button';
import { HelperText, Label, TextErrorMessage } from './Form';
import { isComposingKey, isCopyOfKey } from './isComposingKey';
import { isEmptyNode } from './isEmptyNode';
import { OverlayPortal } from './OverlayPortal';
import { SearchInput } from './SearchInput';
import { searchText } from './searchText';
import { ThemeScopeContext } from './themeScopeContext';
import { getToastRegions } from './toastRegion';
import { isDisabledField, useOnDisabled } from './useDisabledField';
import { useKeyboardInset } from './useKeyboardInset';
import { noOptions, useLoadedOptions } from './useLoadedOptions';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSwipeToClose } from './useSwipeToClose';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';
import { ViewActiveContext } from './viewActiveContext';

export interface PickerOption {
  /** Unique, and not empty. An empty value means that nothing is chosen. */
  value: string;
  /** The text in the list and in the field. Search matches this text. */
  label: string;
  /** A second line of muted text under the label. */
  description?: ReactNode;
  /** An icon or image in front of the label. Hidden from screen readers. */
  icon?: ReactNode;
  disabled?: boolean;
  /** Options with the same group are shown together under this heading. */
  group?: string;
}

/**
 * Finds the options for what the user has typed, without spaces at the ends.
 * The text is empty when the list opens. `signal` is aborted when the user
 * types on or closes the list.
 */
export type PickerLoadOptions = (
  search: string,
  signal: AbortSignal,
) => Promise<readonly PickerOption[]>;

/**
 * Other props go to the field, a button. So a `Tooltip` around a Picker
 * sits on the field. `className` and `style` stay on the outer element.
 */
interface PickerBaseProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  | 'value'
  | 'defaultValue'
  | 'onChange'
  | 'children'
  | 'type'
  | 'form'
  | 'name'
  | 'placeholder'
> {
  /**
   * The options in the list, or a function that finds them, to search on the
   * server. The function is called when the list opens and while the user
   * types, and the list shows the result as it is. A result with no options
   * for an empty search asks the user to type.
   */
  options: readonly PickerOption[] | PickerLoadOptions;
  /**
   * Gives the label and icon of chosen values that are not in `options`, like
   * a value that is chosen before a function in `options` has loaded it. They
   * are not shown in the list, and do not choose anything.
   */
  selectedOptions?: readonly PickerOption[];
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Shown in the field when nothing is chosen. */
  placeholder?: string;
  disabled?: boolean;
  /**
   * Show a search field above the options. Defaults to `true` when there are
   * more than 10 options, and when `options` is a function.
   */
  searchable?: boolean;
  /** Show a button in the field that clears the value. */
  clearable?: boolean;
  /**
   * Show the options in a sheet from the bottom of the screen. Responsive.
   * The default is a sheet on phones and a list under the field on bigger
   * screens.
   */
  sheet?: ResponsiveValue<boolean>;
  /** The name of the value in a form. The value is sent like a native select. */
  name?: string;
  /** The id of the form the value belongs to, when it is outside the form. */
  form?: string;
  required?: boolean;
  /**
   * Set on the hidden native select, like `autoComplete="country"`, so the
   * browser can fill in the value. Browsers may skip a hidden select.
   */
  autoComplete?: string;
  /** The id of the field. Defaults to a generated id. */
  id?: string;
  className?: string;
  style?: CSSProperties;
  /** The ref of the field, a button. */
  ref?: Ref<HTMLButtonElement>;
  autoFocus?: boolean;
  onFocus?: FocusEventHandler<HTMLButtonElement>;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

export interface PickerSingleProps extends PickerBaseProps {
  multiple?: false;
  /** The chosen value, or `null` when nothing is chosen. Makes it controlled. */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
}

export interface PickerMultipleProps extends PickerBaseProps {
  /** Let the user choose more than one option. The value is a list. */
  multiple: true;
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (value: string[]) => void;
}

export type PickerProps = PickerSingleProps | PickerMultipleProps;

const SEARCH_THRESHOLD = 10;
// Rendering thousands of options is slow. At most this many are rendered,
// and the window moves when the user scrolls near one of its ends.
const WINDOW_SIZE = 150;
const WINDOW_STEP = 50;
// How close to an end of the list, in pixels, the window starts to move.
const SCROLL_EDGE = 400;
// A list that scrolled this recently, in milliseconds, and has had no
// `scrollend` since, still moves. A tap on it only stops it. Browsers
// without `scrollend` rely on this time alone.
const SCROLL_SETTLE = 100;
// Keys on the field that go on to the search field or the active option
// after a tap in the sheet (onFieldKeyDownCapture). Other keys keep their
// own default action. Letters and Backspace edit the search.
const FORWARDED_KEYS = new Set([
  'Enter',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);
const MODIFIER_KEYS = new Set(['Shift', 'CapsLock', 'Control', 'Alt', 'Meta']);
// Typing letters on the closed field chooses an option, like a native
// select. A pause this long starts a new word.
const TYPEAHEAD_TIMEOUT = 700;

type StoreValue = string | string[];

function toStoreValue(
  value: string | null | readonly string[] | undefined,
  multiple: boolean,
): StoreValue {
  if (multiple) {
    return Array.isArray(value) ? [...value] : [];
  }
  return typeof value === 'string' ? value : '';
}

// Options with a group are shown under it, where the group is first used.
// The result is in the order the options are shown.
function sortByGroup(options: readonly PickerOption[]) {
  if (!options.some((option) => option.group != null)) {
    return options;
  }
  const groups = new Map<string | undefined, PickerOption[]>();

  for (const option of options) {
    const list = groups.get(option.group);
    if (list) {
      list.push(option);
    } else {
      groups.set(option.group, [option]);
    }
  }
  return [...groups.values()].flat();
}

interface Section {
  group?: string;
  start: number;
  options: PickerOption[];
}

// Splits the shown options into runs with the same group.
function toSections(options: PickerOption[], start: number) {
  const sections: Section[] = [];
  options.forEach((option, index) => {
    const last = sections.at(-1);
    if (last && last.group === option.group) {
      last.options.push(option);
    } else {
      sections.push({
        group: option.group,
        start: start + index,
        options: [option],
      });
    }
  });
  return sections;
}

function clampStart(start: number, total: number) {
  return Math.max(0, Math.min(start, total - WINDOW_SIZE));
}

/**
 * A select with search, many options, groups, icons and descriptions, and
 * more than one choice. It can replace a native `<select>`: it has the same
 * keys and is sent with a form. On phones the options open in a sheet from
 * the bottom.
 */
export function Picker(props: PickerProps) {
  const {
    options,
    selectedOptions = noOptions,
    label,
    hint,
    error,
    placeholder,
    disabled,
    searchable = typeof options === 'function' ||
      options.length > SEARCH_THRESHOLD,
    clearable,
    sheet = [true, false, false],
    name,
    form,
    required,
    autoComplete,
    id,
    className,
    style,
    ref,
    autoFocus,
    onFocus,
    onBlur,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    onKeyDown,
    onPointerDown,
    // Read from `props` below, as their types depend on `multiple`.
    multiple: _multiple,
    value: _value,
    defaultValue: _defaultValue,
    onChange: _onChange,
    ...fieldProps
  } = props;
  const multiple = props.multiple === true;

  const t = useText();
  const reactId = useId();
  const fieldId = id || reactId;
  const hintId = `${fieldId}_hint`;
  const errorId = `${fieldId}_error`;
  const sheetTitleId = `${fieldId}_sheet_title`;
  const itemId = (option: PickerOption) =>
    `${reactId}-option-${optionIndex.get(option)}`;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const isLoader = typeof options === 'function';
  const loaded = useLoadedOptions(isLoader ? options : undefined, search, open);
  // The options the app gave as a list.
  const givenOptions = isLoader ? noOptions : options;
  // The options in the list.
  const listOptions = isLoader ? loaded.options : options;
  const optionIndex = useMemo(
    () => new Map(listOptions.map((option, index) => [option, index])),
    [listOptions],
  );

  // Value
  const [innerValue, setInnerValue] = useState(() =>
    toStoreValue(props.defaultValue, multiple),
  );
  const isControlled = props.value !== undefined;
  // `multiple` can change. The value then gets the new shape.
  const value = toStoreValue(isControlled ? props.value : innerValue, multiple);

  // Before onChange, so a form that is read, checked or sent there has the
  // new value. The next render sets the select from `value` again, also when
  // the app did not take the change.
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const addedOptions = useRef<HTMLOptionElement[]>([]);
  const chooseInSelect = (next: StoreValue) => {
    const select = hiddenSelectRef.current;
    if (!select) {
      return;
    }
    const chosen = new Set(Array.isArray(next) ? next : [next]);

    for (const option of select.options) {
      option.selected = chosen.delete(option.value);
    }
    // Options from a server are not in the select before they are chosen.
    for (const missing of chosen) {
      const option = new Option(missing, missing, false, true);
      select.add(option);
      addedOptions.current.push(option);
    }
    rerender();
  };

  const setValue = (next: StoreValue) => {
    // A <fieldset> around the field can be disabled while the list is open.
    // The list is in a portal, outside the fieldset, so a choice made then
    // is ignored.
    if (isDisabledField(fieldRef.current)) {
      return;
    }
    changeCount.current += 1;
    if (!isControlled) {
      setInnerValue(next);
    }
    chooseInSelect(next);
    if (multiple) {
      (props as PickerMultipleProps).onChange?.(next as string[]);
    } else {
      (props as PickerSingleProps).onChange?.(
        typeof next === 'string' && next !== '' ? next : null,
      );
    }
  };

  const selectedList = Array.isArray(value) ? value : value ? [value] : [];
  const selectedKey = selectedList.join('\u0000');
  // The key holds the list, so a new array with the same values is the same.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const selected = useMemo(() => new Set(selectedList), [selectedKey]);
  const optionsByValue = useMemo(
    () => new Map(givenOptions.map((option) => [option.value, option])),
    [givenOptions],
  );
  const selectedByValue = useMemo(
    () => new Map(selectedOptions.map((option) => [option.value, option])),
    [selectedOptions],
  );
  const chosenOptions = selectedList.map(
    (selectedValue): PickerOption =>
      optionsByValue.get(selectedValue) ??
      selectedByValue.get(selectedValue) ??
      loaded.seen.get(selectedValue) ?? {
        value: selectedValue,
        label: selectedValue,
      },
  );
  const hasValue = chosenOptions.length > 0;

  // The sheet on phones
  const isSheet = useResponsiveValue(sheet);
  const popoverRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const keyboardInset = useKeyboardInset(isSheet, open);
  const swipe = useSwipeToClose({
    enabled: isSheet && open && use(ViewActiveContext) !== false,
    onClose: () => setOpen(false),
    panelRef: popoverRef,
    overlayRef: backdropRef,
    directions: ['down'],
    closeInset: keyboardInset.bottom,
    rubberBand: true,
  });
  const forkedPopoverRef = useForkedRef(popoverRef, keyboardInset.ref);
  // The user works the Picker with a finger: from a touch on the field or
  // the list until a key is pressed or a mouse is used. A tap opens the
  // sheet without the keyboard, as it would cover most of the options. The
  // user taps the search field to type. Focus on an option does not open it
  // either (onOptionFocus).
  const byTouch = useRef(false);

  // The labels made ready for search and typing, once per options list.
  const searchLabels = useMemo(
    () =>
      new Map(listOptions.map((option) => [option, searchText(option.label)])),
    [listOptions],
  );
  // All options in the order they are shown.
  const sortedOptions = useMemo(() => sortByGroup(listOptions), [listOptions]);
  const shownOptions = useMemo(() => {
    // The server has done the search.
    const query = isLoader ? '' : searchText(search.trim());
    return query
      ? sortedOptions.filter((option) =>
          searchLabels.get(option)!.includes(query),
        )
      : sortedOptions;
  }, [sortedOptions, searchLabels, search, isLoader]);
  const total = shownOptions.length;

  // The window of rendered options.
  const [windowStart, setWindowStart] = useState(0);
  const start = clampStart(windowStart, total);
  const end = Math.min(total, start + WINDOW_SIZE);
  const sections = toSections(shownOptions.slice(start, end), start);

  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // The list opens with the first chosen option in the middle, before it is
  // painted. Ariakit may still be placing the popover, so it is done again
  // on the next frame.
  const setListElement = useCallback((list: HTMLDivElement | null) => {
    listRef.current = list;
    // React 19 runs the cleanup instead, but Ariakit may pass null.
    if (!list) {
      return;
    }
    const center = () => {
      const option = list.querySelector<HTMLElement>('[aria-selected="true"]');
      if (option) {
        const offset =
          option.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollTop +=
          offset - (list.clientHeight - option.offsetHeight) / 2;
      }
    };
    center();
    const frame = requestAnimationFrame(center);
    return () => cancelAnimationFrame(frame);
  }, []);
  // An option that stays rendered when the window moves, and where it was.
  // The list is scrolled so it stays in the same place.
  const scrollAnchor = useRef<{ id: string; top: number } | null>(null);
  // An option to make active once it is rendered.
  const pendingMove = useRef<string | null>(null);

  const escape = usePopupEscape();
  const store = Ariakit.useComboboxStore({
    selectedValue: value,
    setSelectedValue: setValue,
    inputValue: search,
    // Not in a transition: Ariakit writes `inputValue` back to the field on
    // every render, so an old value could undo what the user typed.
    setInputValue: (next) => {
      setSearch(next);
      setWindowStart(0);
    },
    resetValueOnHide: true,
    open,
    setOpen: (next) => {
      escape.onOpenChange(next);
      // Ariakit also calls this while the list is open.
      if (next && !open) {
        // Open with the first chosen option in view. Options from a server
        // are loaded again, so they start at the top.
        const index = isLoader
          ? -1
          : shownOptions.findIndex((option) => selected.has(option.value));
        setWindowStart(index < 0 ? 0 : index - WINDOW_SIZE / 3);
      }
      setOpen(next);
    },
  });

  // In a portal, the list is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  const portalRoot = usePortalRoot(store);

  useSafeLayoutEffect(() => {
    const list = listRef.current;
    const root = list?.getRootNode();
    const getById = (elementId: string) =>
      root && 'getElementById' in root
        ? (root as Document | ShadowRoot).getElementById(elementId)
        : (list?.ownerDocument ?? document).getElementById(elementId);
    const anchor = scrollAnchor.current;
    scrollAnchor.current = null;
    if (list && anchor) {
      const element = getById(anchor.id);
      if (element) {
        list.scrollTop += element.getBoundingClientRect().top - anchor.top;
      }
    }
    const move = pendingMove.current;
    if (move && getById(move)) {
      pendingMove.current = null;
      store.move(move);
    }
  }, [start, store]);

  // The first result of a search is active, so Enter chooses it. Ariakit
  // does this too, but not after a key like Enter while it loaded. Not while
  // an input method composes text, as the Enter that ends it would choose
  // the option. Ariakit marks it when the composing ends.
  const composing = useRef(false);
  useEffect(() => {
    const searchField = searchRef.current;
    const first = shownOptions.find((option) => !option.disabled);
    if (
      !isLoader ||
      !searchField ||
      !first ||
      search.trim() === '' ||
      composing.current
    ) {
      return;
    }
    const { activeElement } = searchField.getRootNode() as
      | Document
      | ShadowRoot;
    const { virtualFocus, activeId } = store.getState();
    if (virtualFocus && !activeId && activeElement === searchField) {
      store.move(itemId(first));
    }
    // Only when a new result comes. Later the user can move or scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded.options]);

  // A tap on a list that still glides after a swipe only stops it, like in
  // a native list. Safari on iPhone can send the click to the option that
  // was under the finger when the list started to glide, far from the one
  // the user tapped. The list moves until `scrollend`, or until it has not
  // scrolled for a moment.
  const listScroll = useRef({ time: -Infinity, ended: true });
  // The touch on the list, and if it stops the list: the list moved when it
  // started or while the finger was down. Its scroll position is kept too,
  // as WebKit can send the click before the scroll event. Null after a
  // mouse or pen.
  const listTouch = useRef<{ stopsList: boolean; scrollTop: number } | null>(
    null,
  );
  // After a touch, focus does not go to the search field. Ariakit moved it
  // there from an option it focused: on the mouse events a tap sends (focus
  // on hover), on Safari's focus of a tapped option, and on its own focus of
  // the chosen option when the list opens or after a choice. Done in a tap
  // on an iPhone, that opened the keyboard: the sheet moved up over it, the
  // list moved, and the tap only stopped the list.
  // A mouse moves the pointer before its mouse events.
  const onListPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    byTouch.current = e.pointerType === 'touch';
  };

  const focusOnHover = () => !byTouch.current;

  // Focus that comes to an option goes back to where it was.
  const onOptionFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (!byTouch.current) {
      return;
    }
    // Ariakit leaves focus on the option when its focus is prevented.
    e.preventDefault();
    const from = e.relatedTarget as HTMLElement | null;
    if (from?.isConnected && !listRef.current?.contains(from)) {
      from.focus({ preventScroll: true });
    }
  };

  const onListPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    byTouch.current = e.pointerType === 'touch';
    const { time, ended } = listScroll.current;
    listTouch.current =
      e.pointerType === 'touch'
        ? {
            stopsList: !ended && performance.now() - time < SCROLL_SETTLE,
            scrollTop: e.currentTarget.scrollTop,
          }
        : null;
  };

  // A tap leaves focus where it is, also in the search field. Safari would
  // focus the option, and onOptionFocus would give focus back to the search
  // field. That blur and focus could move the sheet with the keyboard, and
  // the tap would only stop the list.
  const onListMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (listTouch.current) {
      e.preventDefault();
    }
  };

  const onListScrollEnd = () => {
    listScroll.current.ended = true;
  };

  const onListClick = (e: MouseEvent<HTMLDivElement>) => {
    const touch = listTouch.current;
    listTouch.current = null;
    // A click from the keyboard has no pointer, and its detail is 0.
    const moved =
      touch != null &&
      (touch.stopsList ||
        Math.abs(e.currentTarget.scrollTop - touch.scrollTop) >= 1);
    if (moved && e.detail > 0) {
      // Ariakit leaves an option alone when its click is prevented.
      e.preventDefault();
      return;
    }
    // Ariakit makes an option active when it gets focus or the mouse moves
    // over it. After a touch it gets neither (onOptionFocus), so the tapped
    // option is made active here. Arrow keys and Enter then start from it.
    const option =
      touch && e.detail > 0 && (e.target as Element).closest('[role="option"]');
    if (option && option.getAttribute('aria-disabled') !== 'true') {
      store.setActiveId(option.id);
    }
  };

  const onListScroll = (e: UIEvent<HTMLDivElement>) => {
    listScroll.current = { time: performance.now(), ended: false };
    if (listTouch.current) {
      listTouch.current.stopsList = true;
    }
    const list = e.currentTarget;
    const nearEnd =
      end < total &&
      list.scrollTop + list.clientHeight >= list.scrollHeight - SCROLL_EDGE;
    const nearStart = start > 0 && list.scrollTop <= SCROLL_EDGE;
    if (!nearEnd && !nearStart) {
      return;
    }
    // The first option that can be seen is the anchor. It stays rendered.
    // A fast scroll can go past all of them, so then the last one is. Near
    // an end of the window there are always options.
    const listTop = list.getBoundingClientRect().top;
    const items = Array.from(
      list.querySelectorAll<HTMLElement>('[role="option"]'),
    );
    const anchor =
      items.find((item) => item.getBoundingClientRect().bottom >= listTop) ??
      items.at(-1)!;
    scrollAnchor.current = {
      id: anchor.id,
      top: anchor.getBoundingClientRect().top,
    };
    setWindowStart(
      clampStart(start + (nearEnd ? WINDOW_STEP : -WINDOW_STEP), total),
    );
  };

  // Home, End, Page Up and Page Down go through all options, not only the
  // rendered ones.
  const moveTo = (index: number) => {
    const option = shownOptions[index]!;
    if (index >= start && index < end) {
      store.move(itemId(option));
      return;
    }
    pendingMove.current = itemId(option);
    setWindowStart(clampStart(index - WINDOW_SIZE / 2, total));
  };

  // The last key press in the search field.
  const searchKeyRef = useRef<globalThis.KeyboardEvent | null>(null);

  const onListKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    byTouch.current = false;
    // Ariakit sends a copy of a key in the search field to the active option.
    // The keys of an input method are not for the options. Enter picks a word
    // there, and must not also choose one of them.
    const searchKey = searchKeyRef.current;
    if (isCopyOfKey(e.nativeEvent, searchKey)) {
      if (isComposingKey(searchKey)) {
        e.preventDefault();
      }
      return;
    }
    const isInput =
      e.target != null &&
      typeof e.target === 'object' &&
      'tagName' in e.target &&
      (e.target as Element).tagName === 'INPUT';
    // Escape in the search field closes the list, which empties the search.
    // Stopped here, so the field does not use it to clear the text first.
    // Ariakit then closes the list.
    if (e.key === 'Escape' && isInput) {
      e.stopPropagation();
      return;
    }
    if (isInput) {
      searchKeyRef.current = e.nativeEvent;
      if (isComposingKey(e.nativeEvent)) {
        return;
      }
    }
    const { activeId } = store.getState();
    const activeIndex = shownOptions.findIndex(
      (option) => itemId(option) === activeId,
    );
    // In the search field, the keys move the caret until an option is
    // active, like in Ariakit.
    if (activeIndex < 0 && isInput) {
      return;
    }
    // Options are at least 44px high, so this is at most one page.
    const page = Math.max(
      1,
      Math.floor(listRef.current!.clientHeight / 44) - 1,
    );
    const enabled = (option: PickerOption) => !option.disabled;

    const findLast = (test: (option: PickerOption, i: number) => boolean) => {
      for (let i = total - 1; i >= 0; i--) {
        if (test(shownOptions[i]!, i)) {
          return i;
        }
      }
      return -1;
    };

    // A page down goes to the last enabled option in the next page. When
    // all of them are disabled, it goes on to the next enabled option.
    // Without an active option it starts above the first one.
    const pageDown = () => {
      const inPage = findLast(
        (option, i) =>
          enabled(option) && i > activeIndex && i <= activeIndex + page,
      );
      return inPage >= 0
        ? inPage
        : shownOptions.findIndex(
            (option, i) => enabled(option) && i > activeIndex,
          );
    };

    const pageUp = () => {
      if (activeIndex < 0) {
        return shownOptions.findIndex(enabled);
      }
      const inPage = shownOptions.findIndex(
        (option, i) =>
          enabled(option) && i < activeIndex && i >= activeIndex - page,
      );
      return inPage >= 0
        ? inPage
        : findLast((option, i) => enabled(option) && i < activeIndex);
    };
    const keys: Record<string, () => number> = {
      Home: () => shownOptions.findIndex(enabled),
      End: () => findLast(enabled),
      PageDown: pageDown,
      PageUp: pageUp,
    };
    const target = keys[e.key]?.();
    if (target !== undefined) {
      e.preventDefault();
      // -1: no enabled option that way.
      if (target >= 0) {
        moveTo(target);
      }
    }
  };

  // Typing on the closed field
  const typeahead = useRef({ text: '', time: 0 });
  // After a tap in the sheet, focus is on the field behind it. Keys from a
  // keyboard then go on in the search field, as if it had focus: letters
  // and Backspace edit the search, and Enter and the keys that move work on
  // the options. On the field, Enter would close the sheet. Done before Ariakit's own keys,
  // as its typeahead takes the letters first.
  const onFieldKeyDownCapture = (e: KeyboardEvent<HTMLButtonElement>) => {
    fieldProps.onKeyDownCapture?.(e);
    const searchField = searchRef.current;
    const typed = e.key.length === 1 || e.key === 'Backspace';
    if (
      !open ||
      !byTouch.current ||
      !searchField ||
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      (!typed && !FORWARDED_KEYS.has(e.key))
    ) {
      return;
    }
    e.preventDefault();
    // The focus moves on purpose, so onOptionFocus leaves it.
    byTouch.current = false;
    if (typed) {
      searchField.focus({ preventScroll: true });
      store.setInputValue((text) =>
        e.key === 'Backspace' ? text.slice(0, -1) : text + e.key,
      );
      return;
    }
    // Without virtual focus (Ariakit's choice in Safari on a touch screen),
    // the focused option handles Enter, not the search field.
    const { virtualFocus, activeId } = store.getState();
    const activeItem = store.item(activeId)?.element;
    const target = virtualFocus || !activeItem ? searchField : activeItem;
    target.focus({ preventScroll: true });
    target.dispatchEvent(
      new searchField.ownerDocument.defaultView!.KeyboardEvent('keydown', {
        key: e.key,
        code: e.code,
        shiftKey: e.shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  // Ariakit calls this before its own keys, so the user's onKeyDown can turn
  // them off with preventDefault.
  const onFieldKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e);
    // A modifier comes before the key it changes, like Shift before a
    // capital letter. That key is the one that ends touch mode.
    if (!MODIFIER_KEYS.has(e.key)) {
      byTouch.current = false;
    }
    if (
      e.defaultPrevented ||
      open ||
      e.key.length !== 1 ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    const now = Date.now();
    const previous =
      now - typeahead.current.time < TYPEAHEAD_TIMEOUT
        ? typeahead.current.text
        : '';
    // Space opens the list unless it continues a word like "New York".
    if (e.key === ' ' && !previous) {
      return;
    }
    if (searchable) {
      // Start a search with what was typed.
      e.preventDefault();
      setSearch(e.key);
      setWindowStart(0);
      setOpen(true);
      return;
    }
    if (multiple) {
      return;
    }
    e.preventDefault();
    const text = previous + searchText(e.key);
    typeahead.current = { text, time: now };
    // Pressing one letter again goes to the next option with it. More
    // letters look from the chosen option on.
    const repeated = text.split('').every((char) => char === text[0]);
    const prefix = repeated ? searchText(e.key) : text;
    // In the order the options are shown, which groups can change.
    const current = sortedOptions.findIndex((option) => option.value === value);
    const from = repeated ? current + 1 : Math.max(current, 0);
    const match = [
      ...sortedOptions.slice(from),
      ...sortedOptions.slice(0, from),
    ].find(
      (option) =>
        !option.disabled && searchLabels.get(option)!.startsWith(prefix),
    );
    if (match && match.value !== value) {
      setValue(match.value);
    }
  };

  // A hidden native select holds the value for forms and autofill.
  const hasHiddenSelect = !!(name || required || autoComplete);
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLButtonElement>(null);
  const forkedFieldRef = useForkedRef(fieldRef, ref);
  const hiddenSelectRef = useRef<HTMLSelectElement>(null);
  useOnDisabled(fieldRef, open, () => setOpen(false));

  // The browser resets the hidden select to the options that are selected
  // by default, at once. So those are the value a reset goes back to: the
  // default value, or the controlled value, which a reset does not change.
  const defaultList = toStoreValue(props.defaultValue, multiple);
  const resetList = isControlled
    ? selectedList
    : Array.isArray(defaultList)
      ? defaultList
      : defaultList
        ? [defaultList]
        : [];
  const resetKey = resetList.join('\u0000');
  // Chosen values that are not in the options, and default values, get an
  // option of their own, so they are still sent. Once each.
  const missingValues = [
    ...new Set(
      [...selectedList, ...resetList].filter(
        (missing) => !optionsByValue.has(missing),
      ),
    ),
  ];
  // React has its own options for them now. First, as the next effect selects
  // the ones that stay.
  useSafeLayoutEffect(() => {
    addedOptions.current.forEach((option) => option.remove());
    addedOptions.current = [];
  });
  useSafeLayoutEffect(() => {
    const select = hiddenSelectRef.current;
    if (!select) {
      return;
    }
    const resetTo = new Set(
      resetList.length ? resetList : multiple ? [] : [''],
    );
    const chosen = new Set(selectedList.length ? selectedList : ['']);

    for (const option of select.options) {
      option.defaultSelected = resetTo.has(option.value);
      // Setting the default can select an option the user has not touched.
      option.selected = chosen.has(option.value);
    }
    // The keys hold the lists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHiddenSelect, givenOptions, multiple, selectedKey, resetKey]);

  // A form reset puts an uncontrolled value back to the default value, as
  // it is now. The form is found when it is reset, so a form that is
  // rendered later, and named with `form`, works too. Without the hidden
  // select, it is the form named with `form`, or the form the picker is in,
  // like a select without a name.
  const defaultValueRef = useRef(props.defaultValue);
  useEffect(() => {
    defaultValueRef.current = props.defaultValue;
  });
  // Counts the changes of the value, so a reset does not undo a newer one.
  const changeCount = useRef(0);
  useEffect(() => {
    if (isControlled) {
      return;
    }
    // On the document, or the shadow root the picker is in, as the reset
    // event does not leave a shadow root.
    const tree = rootRef.current!.getRootNode() as Document | ShadowRoot;
    const timeouts = new Set<ReturnType<typeof setTimeout>>();
    const onReset = (event: Event) => {
      const root = rootRef.current;
      const owner = hiddenSelectRef.current
        ? hiddenSelectRef.current.form
        : form
          ? tree.getElementById(form)
          : root?.closest('form');
      if (!owner || event.target !== owner) {
        return;
      }
      // A listener after this one can still stop the reset. Wait until the
      // event is done, like the browser does before it resets the form.
      const count = changeCount.current;
      const timeout = setTimeout(() => {
        timeouts.delete(timeout);
        if (!event.defaultPrevented && count === changeCount.current) {
          setInnerValue(toStoreValue(defaultValueRef.current, multiple));
        }
      });
      timeouts.add(timeout);
    };
    tree.addEventListener('reset', onReset, true);
    return () => {
      timeouts.forEach(clearTimeout);
      tree.removeEventListener('reset', onReset, true);
    };
  }, [form, isControlled, multiple]);

  // A browser leaves a selected disabled option out of the form data, while
  // the field shows it. So a chosen or default value stays enabled here.
  // Other disabled options stay disabled, so autofill can not pick them.
  const nativeOptions = useMemo(
    () => {
      const enabled = new Set([...selectedList, ...resetList]);
      return givenOptions.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled && !enabled.has(option.value)}
        >
          {option.label}
        </option>
      ));
    },
    // The keys hold the lists.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [givenOptions, selectedKey, resetKey],
  );

  const describedBy = cx(ariaDescribedBy, !!hint && hintId, !!error && errorId);

  const renderItem = (option: PickerOption, index: number) => {
    const isSelected = selected.has(option.value);
    return (
      <Ariakit.ComboboxItem
        key={option.value}
        id={itemId(option)}
        value={option.value}
        disabled={option.disabled}
        className={styles.item}
        aria-setsize={total}
        aria-posinset={index + 1}
        onFocus={onOptionFocus}
        focusOnHover={focusOnHover}
        // Keeps what the user typed when choosing more than one.
        resetValueOnSelect={false}
      >
        {multiple && (
          <span className={styles.check} aria-hidden="true">
            {isSelected && <HiCheck />}
          </span>
        )}
        {!isEmptyNode(option.icon) && (
          <span className={styles.icon} aria-hidden="true">
            {option.icon}
          </span>
        )}
        <span className={styles.itemText}>
          <span className={styles.itemLabel}>{option.label}</span>
          {!isEmptyNode(option.description) && (
            <span className={styles.description}>{option.description}</span>
          )}
        </span>
        {!multiple && isSelected && (
          <HiCheck className={styles.selectedMark} aria-hidden="true" />
        )}
      </Ariakit.ComboboxItem>
    );
  };

  // Shown in place of the options from a server.
  const getLoadStatus = () => {
    if (loaded.loading) {
      return t('loading');
    }
    if (loaded.failed) {
      return t('picker.failed');
    }
    if (total > 0) {
      return null;
    }
    return searchable && search.trim() === ''
      ? t('picker.typeToSearch')
      : t('picker.noMatches');
  };
  const loadStatus = getLoadStatus();

  // The button goes away while it loads, so focus moves first. After a tap
  // it goes to the field and not to the search field, which would open the
  // on-screen keyboard.
  const onRetry = () => {
    const target = byTouch.current ? fieldRef.current : searchRef.current;
    (target ?? fieldRef.current)?.focus({ preventScroll: true });
    loaded.retry();
  };

  const shownText = hasValue
    ? chosenOptions.map((option) => option.label).join(', ')
    : (placeholder ?? t('picker.placeholder'));
  const singleIcon = !multiple && hasValue ? chosenOptions[0]?.icon : undefined;

  return (
    <div
      ref={rootRef}
      className={cx(styles.root, className)}
      data-error={!!error}
      data-disabled={!!disabled}
      style={style}
    >
      {label && (
        <Ariakit.ComboboxSelectLabel store={store} render={<Label />}>
          {label}
        </Ariakit.ComboboxSelectLabel>
      )}
      {hint && <HelperText id={hintId}>{hint}</HelperText>}
      <div className={styles.fieldContainer}>
        <Ariakit.ComboboxSelect
          {...fieldProps}
          store={store}
          id={fieldId}
          ref={forkedFieldRef}
          disabled={disabled}
          autoFocus={autoFocus}
          onFocus={onFocus}
          onBlur={onBlur}
          onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
            onPointerDown?.(e);
            byTouch.current = e.pointerType === 'touch';
          }}
          onKeyDown={onFieldKeyDown}
          onKeyDownCapture={onFieldKeyDownCapture}
          // Picker has its own typing on the closed field. Ariakit's would
          // prevent the default of letter keys first, and then a prevented
          // key from the user's onKeyDown could not be told apart.
          typeahead={open}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={describedBy || undefined}
          // `error` and `required` win over the caller's own values.
          aria-invalid={error ? true : (fieldProps['aria-invalid'] ?? false)}
          aria-required={
            required ? true : (fieldProps['aria-required'] ?? undefined)
          }
          className={cx(
            styles.field,
            clearable && hasValue && styles.withClear,
          )}
          data-placeholder={!hasValue || undefined}
        >
          {singleIcon != null && (
            <span className={styles.icon} aria-hidden="true">
              {singleIcon}
            </span>
          )}
          <span className={styles.value}>{shownText}</span>
          <span className={styles.arrow} aria-hidden="true">
            <HiChevronUpDown />
          </span>
        </Ariakit.ComboboxSelect>
        {clearable && hasValue && !disabled && (
          <button
            type="button"
            className={styles.clear}
            aria-label={t('picker.clear')}
            onClick={() => {
              setValue(multiple ? [] : '');
              fieldRef.current?.focus();
            }}
          >
            <HiXMark aria-hidden="true" />
          </button>
        )}
      </div>

      {hasHiddenSelect && (
        <select
          ref={hiddenSelectRef}
          className={styles.hiddenSelect}
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          form={form}
          required={required}
          disabled={disabled}
          autoComplete={autoComplete}
          multiple={multiple}
          value={value}
          // The browser points at this select when `required` fails.
          onFocus={() => fieldRef.current?.focus()}
          onChange={(e) => {
            setValue(
              multiple
                ? Array.from(e.currentTarget.selectedOptions, (o) => o.value)
                : e.currentTarget.value,
            );
          }}
        >
          {!multiple && <option value="" />}
          {nativeOptions}
          {missingValues.map((missing) => (
            <option key={`missing-${missing}`} value={missing}>
              {missing}
            </option>
          ))}
        </select>
      )}

      {/* Portaled, so a parent with overflow hidden does not cut it off.
          Inside a Modal or a <dialog> it goes into it (see usePortalRoot).
          The sheet is fixed at the bottom of the screen either way. */}
      <OverlayPortal value={portalRoot.root}>
        <Ariakit.ComboboxPopover
          store={store}
          ref={forkedPopoverRef}
          unmountOnHide
          portal={portalRoot.portal}
          fixed={portalRoot.fixed}
          lang={portalRoot.lang}
          hideOnEscape={escape.hideOnEscape}
          gutter={4}
          sameWidth={!isSheet}
          modal={isSheet}
          getPersistentElements={() => getToastRegions(popoverRef.current)}
          // useHotkeys waits while the sheet is open.
          data-dmk-modal={isSheet ? '' : undefined}
          // After a tap, focus stays on the field, so the keyboard stays
          // closed. Ariakit keeps the field in reach of screen readers while
          // the sheet is open, as a persistent element of the modal.
          autoFocusOnShow={() => !(isSheet && byTouch.current)}
          aria-labelledby={
            isSheet ? (label ? sheetTitleId : ariaLabelledBy) : undefined
          }
          aria-label={isSheet && !label ? ariaLabel : undefined}
          // A tap on the backdrop closes the sheet and gives focus back to the
          // field. Ariakit does not give focus back after a click outside.
          hideOnInteractOutside={!isSheet}
          backdrop={
            isSheet ? (
              // The sheet is closed with Escape or the swipe, so the backdrop
              // needs no key handler.
              <Backdrop
                ref={backdropRef}
                isOpen={open}
                className={styles.backdrop}
                onClick={() => setOpen(false)}
              />
            ) : (
              false
            )
          }
          // The sheet is placed with CSS at the bottom of the screen.
          updatePosition={isSheet ? () => {} : undefined}
          wrapperProps={
            isSheet
              ? {
                  style: {
                    position: 'fixed',
                    inset: 'auto 0 0 0',
                    width: 'auto',
                  },
                }
              : undefined
          }
          className={cx(
            styles.popover,
            isSheet && styles.sheet,
            isLoader && styles.loader,
            themeScope?.className,
          )}
          style={{
            ...themeScope?.style,
            ...keyboardInset.style,
          }}
          onKeyDownCapture={onListKeyDown}
        >
          {isSheet && (
            <div className={styles.sheetHeader} {...swipe}>
              <div className={styles.handle} aria-hidden="true" />
              <div className={styles.sheetTitle} id={sheetTitleId}>
                {label}
              </div>
              {/* Without a close button of its own, Ariakit adds a hidden one
                with an English name. */}
              <Ariakit.ComboboxDismiss
                store={store}
                className={styles.sheetClose}
                aria-label={t('close')}
              >
                <HiXMark aria-hidden="true" />
              </Ariakit.ComboboxDismiss>
            </div>
          )}
          {searchable && (
            <div className={styles.search}>
              <Ariakit.Combobox
                store={store}
                ref={searchRef}
                autoSelect
                onChange={(e) => {
                  composing.current = (e.nativeEvent as InputEvent).isComposing;
                }}
                onCompositionEnd={() => {
                  composing.current = false;
                }}
                render={(inputProps) => (
                  <SearchInput
                    {...inputProps}
                    aria-label={t('picker.search')}
                    placeholder={t('picker.search')}
                  />
                )}
              />
            </div>
          )}
          <Ariakit.ComboboxList
            store={store}
            ref={setListElement}
            className={styles.list}
            aria-multiselectable={multiple || undefined}
            aria-busy={(isLoader && loaded.loading) || undefined}
            onScroll={onListScroll}
            onScrollEnd={onListScrollEnd}
            onPointerDownCapture={onListPointerDown}
            onPointerMoveCapture={onListPointerMove}
            onMouseDownCapture={onListMouseDown}
            onClickCapture={onListClick}
          >
            {sections.map((section) =>
              section.group == null ? (
                section.options.map((option, i) =>
                  renderItem(option, section.start + i),
                )
              ) : (
                <Ariakit.ComboboxGroup
                  key={`group-${section.group}`}
                  className={styles.group}
                >
                  <Ariakit.ComboboxGroupLabel className={styles.groupLabel}>
                    {section.group}
                  </Ariakit.ComboboxGroupLabel>
                  {section.options.map((option, i) =>
                    renderItem(option, section.start + i),
                  )}
                </Ariakit.ComboboxGroup>
              ),
            )}
            {total === 0 && !isLoader && (
              <div className={styles.empty} role="status">
                {t('picker.noMatches')}
              </div>
            )}
          </Ariakit.ComboboxList>
          {isLoader && (
            <div className={cx(loadStatus != null && styles.loadStatus)}>
              {/* Always there, so screen readers read it when it changes. */}
              <div role="status">{loadStatus}</div>
              {loaded.failed && (
                <Button
                  size="s"
                  variant="outlined"
                  onPointerDown={(e) => {
                    byTouch.current = e.pointerType === 'touch';
                  }}
                  onClick={onRetry}
                >
                  {t('picker.tryAgain')}
                </Button>
              )}
            </div>
          )}
        </Ariakit.ComboboxPopover>
      </OverlayPortal>

      {error && (
        <TextErrorMessage role="alert" id={errorId}>
          {error}
        </TextErrorMessage>
      )}
    </div>
  );
}
