import styles from './ActionSheet.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useId,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Button, type ButtonIntent } from './Button';
import {
  type Ask,
  DialogRequestProvider,
  useDialogRequest,
} from './DialogRequest';
import { isComposingKey } from './isComposingKey';
import { isEmptyNode } from './isEmptyNode';
import { getWindowTop } from './keyboard';
import { Modal } from './Modal';
import { SearchInput } from './SearchInput';
import { searchText } from './searchText';
import { useTheme } from './theme';
import { PortalPlaceContext } from './usePortalRoot';
import { useResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSheetAppearance } from './useSheetAppearance';
import { useText } from './useText';
import { createNamedContext, cx, useForkedRef } from './utils';

export interface ActionSheetAction<Id extends string = string> {
  /** Unique within the sheet. Returned as given, also after a search. */
  id: Id;
  /** The name of the action. Search matches this text. */
  label: string;
  /**
   * A note under the label. Search matches it too when it is a string or a
   * number.
   */
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  /**
   * Danger changes the color. Other intents look like a normal action. The
   * caller decides whether to ask for confirmation.
   */
  intent?: ButtonIntent;
}

export interface ActionSheetOptions<Id extends string = string> {
  /** The heading and accessible name of the dialog. */
  title: ReactNode;
  /**
   * A short text under the title that explains the choice. Screen readers
   * read it with the title when the sheet opens.
   */
  message?: ReactNode;
  actions: readonly ActionSheetAction<Id>[];
  /** Show a search field. Defaults to true with more than ten actions. */
  searchable?: boolean;
  /**
   * The text of the Cancel button. A sheet with the `native` look only has
   * that button when you set this, as it has a close button at the top.
   */
  cancelLabel?: ReactNode;
  /**
   * `list` is a sheet with a heading and rows on phones, and a compact
   * dialog on larger screens. `grouped` is the iOS look: centered rows in
   * a card and Cancel in a card of its own on phones, and a popover next
   * to the button that opened it on larger screens, without Cancel. Set it
   * for the whole app with `actionSheet.appearance` in the theme. Defaults
   * to that, or `list`.
   */
  appearance?: ActionSheetAppearance;
}

export type ActionSheetAppearance = 'list' | 'grouped';

type Choose = <Id extends string>(
  options: ActionSheetOptions<Id>,
) => Promise<Id | null>;

const ActionSheetContext = createNamedContext<Ask<
  ActionSheetOptions,
  string | null
> | null>('ActionSheetContext', null);

/** Put one at the root of the app for useActionSheet. */
export function ActionSheetProvider({ children }: { children: ReactNode }) {
  return (
    <DialogRequestProvider
      context={ActionSheetContext}
      cancelled={null}
      render={(options, isOpen, answer, revision) => (
        <ActionSheet
          {...options}
          isOpen={isOpen}
          answer={answer}
          revision={revision}
        />
      )}
    >
      {children}
    </DialogRequestProvider>
  );
}

/**
 * Choose one action in a sheet on phones or a dialog on larger screens.
 * Resolves with its ID, or null on dismissal, replacement or provider unmount.
 */
export function useActionSheet(): Choose {
  // Each request can only answer with an ID from its own actions or null.
  const request = useDialogRequest(ActionSheetContext, 'ActionSheet');
  // Older themes, and themes made without it, have no `actionSheet`.
  const { actionSheet } = useTheme().theme.tokens as {
    actionSheet?: { appearance?: ActionSheetAppearance };
  };
  // Like the theme in useDialogRequest: the latest when asked, and the
  // function stays the same when the theme changes.
  const themeAppearance = useRef(actionSheet?.appearance);
  useInsertionEffect(() => {
    themeAppearance.current = actionSheet?.appearance;
  }, [actionSheet?.appearance]);
  return useCallback(
    ((options) =>
      request({
        ...options,
        appearance: options.appearance ?? themeAppearance.current,
      })) as Choose,
    [request],
  );
}

interface SheetProps extends ActionSheetOptions {
  isOpen: boolean;
  answer: (id: string | null) => void;
  revision: number;
}

function ActionSheet({
  title,
  message,
  actions,
  searchable = actions.length > 10,
  cancelLabel,
  appearance,
  isOpen,
  answer,
  revision,
}: SheetProps) {
  const isSheet = useResponsiveValue([true, false, false]);
  const grouped = appearance === 'grouped';
  const isPopover = grouped && !isSheet;
  const isNative = useSheetAppearance() === 'native' && isSheet && !grouped;
  // What the sheet was opened from. A press on an icon in a button counts
  // as the button. Found while the sheet renders, before the click can
  // replace the icon. Not `finalFocus`, which is empty while the open
  // modal makes the page inert.
  const field = use(PortalPlaceContext)?.field;
  const [placeNextToAnchor] = useState(() => {
    const anchor =
      field?.closest('button, a[href], [role="button"]') ?? field ?? null;
    return placeNextTo(() => (anchor?.isConnected ? anchor : null));
  });
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // On phones, leave the keyboard closed until the user taps Search.
  // Ariakit focuses again if the ref changes when the viewport resizes.
  const preferredFocus = searchable && !isSheet ? searchRef : buttonRef;
  const [initialFocusRef] = useState(preferredFocus);

  // Ariakit focuses on open. A replacement resets just the content, so the
  // same dialog still knows where to return focus when it closes.
  const focusedRevision = useRef(revision);
  useSafeLayoutEffect(() => {
    if (revision !== focusedRevision.current) {
      focusedRevision.current = revision;
      // The popover has no Cancel. With no enabled action and no Search,
      // the dialog takes focus, as Ariakit does on open.
      (preferredFocus.current ?? dialogRef.current)?.focus();
    }
  }, [revision, preferredFocus]);

  // The popover has no Cancel, and the native look has a close button at the
  // top instead. When the window changes size, the focused one of them can go
  // away, so focus goes where that look would put it. Focus that is still in
  // the sheet stays.
  const hasCancel = !isPopover && (!isNative || cancelLabel != null);
  const buttons = `${hasCancel} ${isNative}`;
  const focusedButtons = useRef(buttons);
  useSafeLayoutEffect(() => {
    if (buttons === focusedButtons.current) {
      return;
    }
    focusedButtons.current = buttons;

    const dialog = dialogRef.current;
    const active = document.activeElement;
    // Modal hides its close button, and does not remove it.
    const hasFocus =
      active &&
      dialog?.contains(active) &&
      getComputedStyle(active).display !== 'none';
    if (isOpen && !hasFocus) {
      (preferredFocus.current ?? dialog)?.focus();
    }
  }, [buttons, isOpen, preferredFocus]);

  // A closed panel stays in the DOM, hidden. It has no leave animation,
  // so it stops following the button at once.
  const panelRef = useForkedRef(
    dialogRef,
    isPopover && isOpen ? placeNextToAnchor : undefined,
  );

  const description = !isEmptyNode(message) && (
    <Ariakit.DialogDescription render={<div />} className={styles.message}>
      {message}
    </Ariakit.DialogDescription>
  );

  return (
    <Modal
      // The grouped look shows the title in its card.
      title={grouped ? undefined : title}
      sheet={isSheet}
      ref={panelRef}
      className={cx(
        styles.dialog,
        !isSheet && !grouped && styles.compact,
        isNative && styles.native,
        grouped && styles.grouped,
        isPopover && styles.popover,
      )}
      initialFocusRef={initialFocusRef}
      isOpen={isOpen}
      onDismiss={() => answer(null)}
      hideCloseButton={!isNative}
    >
      <Actions
        // A new request starts with a new message and new actions.
        key={revision}
        header={
          grouped ? (
            <div className={styles.header}>
              <Ariakit.DialogHeading className={styles.title}>
                {title}
              </Ariakit.DialogHeading>
              {description}
            </div>
          ) : (
            description
          )
        }
        grouped={grouped}
        // On an iPad, a tap outside closes the popover. Escape does too.
        hasCancel={hasCancel}
        actions={actions}
        searchable={searchable}
        cancelLabel={cancelLabel}
        answer={answer}
        searchRef={searchRef}
        buttonRef={buttonRef}
      />
    </Modal>
  );
}

interface ActionsProps extends Pick<
  SheetProps,
  'actions' | 'searchable' | 'cancelLabel' | 'answer'
> {
  header: ReactNode;
  grouped: boolean;
  hasCancel: boolean;
  searchRef: RefObject<HTMLInputElement | null>;
  buttonRef: RefObject<HTMLButtonElement | null>;
}

function Actions({
  header,
  grouped,
  hasCancel,
  actions,
  searchable,
  cancelLabel,
  answer,
  searchRef,
  buttonRef,
}: ActionsProps) {
  const t = useText();
  const [search, setSearch] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const texts = useMemo(
    () => (searchable ? actions.map(actionText) : []),
    [actions, searchable],
  );
  const query = searchText(search.trim());
  const shown = query
    ? actions.filter((_, i) => texts[i].includes(query))
    : actions;
  const first = shown.findIndex((action) => !action.disabled);

  // Native buttons keep Tab, Space and Enter. Arrows also work from Search.
  function navigate(event: KeyboardEvent<HTMLElement>) {
    const { key, target } = event;
    const inSearch = target === searchRef.current;
    if (event.defaultPrevented || isComposingKey(event.nativeEvent)) {
      return;
    }
    if (inSearch && key === 'Escape') {
      // SearchInput would otherwise clear the text and keep the sheet open.
      event.preventDefault();
      answer(null);
      return;
    }
    if (
      key !== 'ArrowDown' &&
      key !== 'ArrowUp' &&
      (inSearch || (key !== 'Home' && key !== 'End'))
    ) {
      return;
    }
    event.preventDefault();
    const buttons = Array.from(
      list.current!.querySelectorAll<HTMLButtonElement>(
        ':scope > button:enabled',
      ),
    );
    const index = buttons.indexOf(target as HTMLButtonElement);
    if (key === 'ArrowDown') {
      (buttons[index + 1] ?? buttons[0])?.focus();
    } else if (key === 'ArrowUp') {
      (buttons[index - 1] ?? buttons.at(-1))?.focus();
    } else {
      (key === 'Home' ? buttons[0] : buttons.at(-1))?.focus();
    }
  }

  const choices = (
    <>
      {header}
      {searchable && (
        <SearchInput
          ref={searchRef}
          className={styles.search}
          // A portal in a native dialog can be inside the caller's form.
          // Keep Enter in Search from submitting it.
          form=""
          aria-label={t('picker.search')}
          placeholder={t('picker.search')}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          onKeyDown={navigate}
        />
      )}
      <div className={styles.list} ref={list}>
        {shown.map((action, i) => (
          <Action
            key={action.id}
            action={action}
            ref={i === first ? buttonRef : undefined}
            onKeyDown={navigate}
            onClick={() => answer(action.id)}
          />
        ))}
        {shown.length === 0 && (
          <div role="status" className={styles.empty}>
            {t('picker.noMatches')}
          </div>
        )}
      </div>
    </>
  );
  const cancelProps = {
    ref: first < 0 ? buttonRef : undefined,
    onClick: () => answer(null),
    children: cancelLabel ?? t('dialog.cancel'),
  };

  if (!grouped) {
    return (
      <>
        {choices}
        {hasCancel && (
          <Button
            variant="outlined"
            className={styles.cancel}
            {...cancelProps}
          />
        )}
      </>
    );
  }
  return (
    <>
      <div className={styles.group}>{choices}</div>
      {hasCancel && (
        <button type="button" className={styles.cancelGroup} {...cancelProps} />
      )}
    </>
  );
}

const margin = 16;
const gap = 8;

// A ref for the popover of the grouped look on larger screens. It is placed
// below the button it was opened from, or above when there is no room
// below, like on an iPad. Without that button, or when it is hidden, like
// an item of a menu that closed, it is centered. It stays in the visible
// part of the window, above an on-screen keyboard too.
//
// The button can move without an event: a font or other content loads, or
// it is hidden. So the place is checked once per frame while the popover
// is open, and written only when it changes.
function placeNextTo(getAnchor: () => Element | null) {
  return (element: HTMLElement | null) => {
    // React 19 calls a ref with a cleanup function only with the element.
    const panel = element!;
    const win = panel.ownerDocument.defaultView!;
    let placed = '';
    const update = () => {
      const { clientWidth, clientHeight } = panel.ownerDocument.documentElement;
      // The keyboard shrinks and pans the visual viewport. A zoomed page
      // keeps the layout viewport, as the visual one is then only a part.
      const visual = win.visualViewport;
      // Rects do not start at the top of the window when iOS has moved the page.
      const windowTop = getWindowTop(win);
      const area =
        visual && Math.abs(visual.scale - 1) < 0.01
          ? {
              top: visual.offsetTop + windowTop,
              left: visual.offsetLeft,
              width: visual.width,
              height: visual.height,
            }
          : {
              top: windowTop,
              left: 0,
              width: clientWidth,
              height: clientHeight,
            };
      const maxHeight = area.height - 2 * margin;
      const width = panel.offsetWidth;
      const height = Math.min(panel.offsetHeight, maxHeight);
      const anchor = getAnchor()?.getBoundingClientRect();
      let left = area.left + (area.width - width) / 2;
      let top = area.top + (area.height - height) / 2;
      if (anchor && (anchor.width > 0 || anchor.height > 0)) {
        left = anchor.left + anchor.width / 2 - width / 2;
        const below = area.top + area.height - margin - anchor.bottom - gap;
        const above = anchor.top - gap - margin - area.top;
        top =
          height <= below || below >= above
            ? anchor.bottom + gap
            : anchor.top - gap - height;
      }
      const clamp = (value: number, start: number, size: number) =>
        Math.max(start + margin, Math.min(value, start + size - margin));
      const x = clamp(left, area.left, area.width - width);
      const y = clamp(top, area.top, area.height - height) - windowTop;
      const next = `${x} ${y} ${maxHeight}`;
      if (next !== placed) {
        placed = next;
        panel.style.left = `${x}px`;
        panel.style.top = `${y}px`;
        panel.style.maxHeight = `${maxHeight}px`;
      }
    };
    let frame = 0;
    const loop = () => {
      update();
      frame = win.requestAnimationFrame(loop);
    };
    loop();
    return () => {
      win.cancelAnimationFrame(frame);
      // A new request with another look, or a phone-sized window, uses the
      // same panel, placed by Modal.
      panel.style.removeProperty('left');
      panel.style.removeProperty('top');
      panel.style.removeProperty('max-height');
    };
  };
}

// The label, and the description when it is plain text. A new line keeps
// a search from matching the end of one and the start of the other, as
// Search can not hold one.
function actionText({ label, description }: ActionSheetAction) {
  return searchText(
    typeof description === 'string' || typeof description === 'number'
      ? `${label}\n${description}`
      : label,
  );
}

function Action({
  action,
  ref,
  onKeyDown,
  onClick,
}: {
  action: ActionSheetAction;
  ref?: RefObject<HTMLButtonElement | null>;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onClick: () => void;
}) {
  const descriptionId = useId();
  return (
    <button
      ref={ref}
      type="button"
      className={cx(styles.action, action.intent === 'danger' && styles.danger)}
      aria-describedby={
        isEmptyNode(action.description) ? undefined : descriptionId
      }
      disabled={action.disabled}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      {!isEmptyNode(action.icon) && (
        <span className={styles.icon} aria-hidden>
          {action.icon}
        </span>
      )}
      <span className={styles.text}>
        {action.label}
        {!isEmptyNode(action.description) && (
          // Read once as a description, separate from the button's name.
          <span aria-hidden id={descriptionId} className={styles.description}>
            {action.description}
          </span>
        )}
      </span>
    </button>
  );
}
