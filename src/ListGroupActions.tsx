import styles from './ListGroup.module.scss';

import {
  type ComponentType,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { IoIosMore } from 'react-icons/io';

import { focusedElement } from './activeElement';
import { type ButtonIntent } from './Button';
import { useHaptic } from './haptics';
import { isEmptyNode } from './isEmptyNode';
import {
  closeOpenRow,
  createRowSwipe,
  ownControl,
  type RowSwipe,
} from './rowSwipe';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';

export interface ListGroupItemAction {
  /** Unique within the row. */
  id: string;
  label: string;
  /** Shown over the label, and hidden from screen readers. */
  icon?: ReactNode;
  /**
   * The color of the button. `neutral` (the default) is gray, `none` the
   * primary color, and `danger` for actions that delete.
   */
  intent?: ButtonIntent;
  /** Shown, but can not be chosen. */
  disabled?: boolean;
  /** A long swipe runs it. The first one that is not disabled counts. */
  fullSwipe?: boolean;
  /** Runs at once. Ask "are you sure?" here when it is needed. */
  onSelect: () => void;
}

const noActions: readonly ListGroupItemAction[] = [];

const leftOf = (element: Element | null) =>
  element?.getBoundingClientRect().left ?? 0;

// When the buttons scroll. The browser leaves one that is half visible, and
// `scrollIntoView` can move the page too.
const showWhole = ({ currentTarget, target }: FocusEvent) => {
  const panel = currentTarget.getBoundingClientRect();
  const button = target.getBoundingClientRect();
  currentTarget.scrollLeft +=
    Math.min(0, button.left - panel.left) +
    Math.max(0, button.right - panel.right);
};

const findFull = (actions: readonly ListGroupItemAction[], wanted?: string) =>
  actions.find(
    ({ id, fullSwipe, disabled }) =>
      fullSwipe && !disabled && (wanted === undefined || id === wanted),
  );

interface MenuRequest {
  /** Where it was opened, from the corner of the row, so it scrolls along. */
  point: { x: number; y: number } | null;
  row: HTMLElement;
  /**
   * The left side of the row, from the left side of its list. The row itself
   * can still be on its way back from a swipe, and the menu must not follow.
   */
  rowLeft: number;
  returnFocus: HTMLElement | null;
}

export interface RowMenuProps extends MenuRequest {
  id: string;
  actions: readonly ListGroupItemAction[];
  labelledBy: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

// Not the type of `RowMenu`: an import of its type can load the file.
type Menu = ComponentType<RowMenuProps>;

let loadedMenu: Menu | null = null;
let loading: Promise<Menu> | null = null;

// One time for all rows. A load that failed is tried again the next time.
function loadMenu() {
  loading ??= import('./ListGroupMenu').then(
    (module) => (loadedMenu = module.RowMenu),
    (error: unknown) => {
      loading = null;
      throw error;
    },
  );
  return loading;
}

/**
 * The actions of a `ListGroupItem`: buttons that a swipe shows, and a menu
 * for a long press, a right click, the keyboard and screen readers.
 *
 * A list can have many rows, so a row that is at rest only has the button of
 * the menu. The rest is made when it is first used.
 */
export function useRowActions(
  actions: readonly ListGroupItemAction[] = noActions,
) {
  const hasActions = actions.length > 0;
  const haptic = useHaptic();
  const moreId = useId();
  const labelId = `${moreId}-label`;
  const menuId = `${moreId}-menu`;
  const [isShown, setIsShown] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [fullId, setFullId] = useState<string | null>(null);
  const [menu, setMenu] = useState<(MenuRequest & { Menu: Menu }) | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const swipe = useRef<RowSwipe | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const host = useRef<Element | null>(null);
  // What had focus in the row before it opened.
  const cameFrom = useRef<HTMLElement | null>(null);

  if (!hasActions && isMenuOpen) {
    setIsMenuOpen(false);
  }

  // The gesture outlives a render, so it reads the latest actions.
  const latest = useRef({ actions, haptic });
  useSafeLayoutEffect(() => {
    latest.current = { actions, haptic };
    // Another element for the row, by a new `as`, starts closed.
    const row = more.current?.closest('[data-swipe-row]') ?? null;
    if (row && host.current && row !== host.current) {
      swipe.current?.reset();
      swipe.current = null;
      setIsMenuOpen(false);
    }
    host.current = row ?? host.current;
    if (hasActions) {
      swipe.current?.measure(panel.current);
    } else {
      swipe.current?.reset();
    }
  });

  useSafeLayoutEffect(
    () => () => {
      swipe.current?.reset();
      swipe.current = null;
    },
    [],
  );

  // The content of an open row can not be seen, so focus goes to the buttons.
  useSafeLayoutEffect(() => {
    const focused = focusedElement() as HTMLElement | null | undefined;
    if (
      !isOpen ||
      !focused ||
      !swipe.current?.row.contains(focused) ||
      panel.current?.contains(focused)
    ) {
      return;
    }
    const button = panel.current?.querySelector<HTMLElement>(
      'button:not(:disabled, [hidden])',
    );
    cameFrom.current = focused;
    if (button) {
      button.focus({ preventScroll: true });
    } else {
      focused.blur();
    }
  }, [isOpen]);

  // Ready before the first long press, in most cases.
  useEffect(() => {
    if (hasActions) {
      loadMenu().catch(() => {});
    }
  }, [hasActions]);

  const openMenu = (
    row: HTMLElement,
    point: { x: number; y: number } | null,
    returnFocus: HTMLElement | null,
  ) => {
    const { left, top } = row.getBoundingClientRect();
    const restLeft = left - (swipe.current?.shift() ?? 0);
    const show = (Menu: Menu) => {
      setMenu({
        Menu,
        row,
        rowLeft: restLeft - leftOf(row.parentElement),
        point: point && { x: point.x - restLeft, y: point.y - top },
        returnFocus,
      });
      setIsMenuOpen(true);
    };

    // Also another one, or it would take the Escape of the menu.
    closeOpenRow();
    swipe.current?.close();
    if (loadedMenu) {
      show(loadedMenu);
      return;
    }

    // On a slow network the user can be busy with something else when it is
    // here.
    const doc = row.ownerDocument;
    const waiting = new AbortController();
    const stop = () => waiting.abort();
    const options = { capture: true, signal: waiting.signal };
    doc.addEventListener('pointerdown', stop, options);
    doc.addEventListener('keydown', stop, options);

    const finish = (Menu: Menu | null) => {
      const isStale =
        waiting.signal.aborted ||
        !row.isConnected ||
        latest.current.actions.length === 0;

      stop();
      if (isStale) {
        return;
      }
      if (Menu) {
        show(Menu);
      } else {
        showButtons(row, point === null);
      }
    };
    void loadMenu().then(finish, () => finish(null));
  };

  // Without the menu, for example offline, the buttons of a swipe do the same.
  const showButtons = (row: HTMLElement, byKeyboard: boolean) => {
    if (byKeyboard) {
      // From here it goes to the first button. A screen reader can press this
      // one without focus on it.
      more.current?.focus({ preventScroll: true });
    }
    getSwipe(row).openAll();
  };

  const getSwipe = (row: HTMLElement) => {
    if (swipe.current?.row === row) {
      return swipe.current;
    }
    swipe.current?.reset();
    swipe.current = createRowSwipe(row, {
      onShow: () => {
        // The buttons follow the finger from this move on.
        flushSync(() => setIsShown(true));
        swipe.current?.measure(panel.current);
      },
      onHidden: () => setIsShown(false),
      onOpenChange: (open) => {
        // Focus on a button that goes away would be lost.
        if (!open) {
          const from = cameFrom.current;
          cameFrom.current = null;
          if (panel.current?.contains(focusedElement() ?? null)) {
            (from?.isConnected ? from : more.current)?.focus({
              preventScroll: true,
            });
          }
        }
        setIsOpen(open);
      },
      fullSwipeId: () => findFull(latest.current.actions)?.id ?? null,
      isFullSwipe: (id) => findFull(latest.current.actions, id) != null,
      onFullChange: (id) => {
        setFullId(id);
        if (id !== null) {
          latest.current.haptic('impact');
        }
      },
      onFullSwipe: (id) => findFull(latest.current.actions, id)?.onSelect(),
      onMenu: (point, byTouch) => {
        if (byTouch) {
          latest.current.haptic('impact');
        }
        const focused = focusedElement();
        openMenu(
          row,
          // The menu key, in a browser that does not say where.
          point.x || point.y ? point : null,
          focused && row.contains(focused) ? (focused as HTMLElement) : null,
        );
      },
    });
    return swipe.current;
  };

  // Portals in the row, and a list in the row, send their events here too. The
  // rows of that list can be without actions.
  const isOwnEvent = (event: { currentTarget: Element; target: EventTarget }) =>
    (event.target as Element).closest('[data-swipe-row], [data-list-group]') ===
    event.currentTarget;

  const full = findFull(actions);

  const rowProps = hasActions
    ? {
        'data-swipe-row': isOpen ? 'open' : '',
        onPointerDown: (event: PointerEvent<HTMLElement>) => {
          if (!event.defaultPrevented && isOwnEvent(event)) {
            getSwipe(event.currentTarget).press(event.nativeEvent);
          }
        },
        onContextMenu: (event: MouseEvent<HTMLElement>) => {
          if (
            event.defaultPrevented ||
            !isOwnEvent(event) ||
            ownControl(event.target as Element, event.currentTarget)
          ) {
            return;
          }
          event.preventDefault();
          getSwipe(event.currentTarget).contextMenu(event.nativeEvent, {
            x: event.clientX,
            y: event.clientY,
          });
        },
      }
    : null;

  const parts = hasActions && (
    <>
      <MoreButton
        id={moreId}
        labelId={labelId}
        menuId={menuId}
        buttonRef={more}
        isOpen={isMenuOpen}
        // While its menu is open. Not for a long press on the row.
        isShown={isMenuOpen && menu?.point === null}
        onOpen={(row) => openMenu(row, null, more.current)}
      />
      {isShown && (
        <div
          ref={panel}
          className={styles.actions}
          data-full={fullId !== null || undefined}
          // On the way out they can not be pressed.
          inert={!isOpen}
          onFocus={showWhole}
        >
          <OverflowButton
            onOpen={(row, point) => openMenu(row, point, more.current)}
          />
          {actions.map(
            ({ id, label, icon, intent = 'neutral', disabled, onSelect }) => (
              <button
                key={id}
                type="button"
                className={styles.action}
                data-row-actions=""
                data-intent={intent}
                data-expanded={fullId === id || undefined}
                data-full-swipe={full?.id === id || undefined}
                disabled={disabled}
                onClick={() => {
                  try {
                    onSelect();
                  } finally {
                    swipe.current?.close();
                  }
                }}
              >
                {!isEmptyNode(icon) && (
                  <span className={styles.actionIcon} aria-hidden>
                    {icon}
                  </span>
                )}
                <span className={styles.actionLabel}>{label}</span>
              </button>
            ),
          )}
        </div>
      )}
      {menu && (
        <menu.Menu
          id={menuId}
          row={menu.row}
          rowLeft={menu.rowLeft}
          point={menu.point}
          returnFocus={menu.returnFocus}
          actions={actions}
          labelledBy={`${moreId} ${labelId}`}
          isOpen={isMenuOpen}
          onOpenChange={setIsMenuOpen}
        />
      )}
    </>
  );

  return { rowProps, parts, labelId };
}

// The first button of a swipe, when the row has no room for all of them.
// rowSwipe.ts shows and hides it.
function OverflowButton({
  onOpen,
}: {
  onOpen: (row: HTMLElement, point: { x: number; y: number } | null) => void;
}) {
  const t = useText();
  return (
    <button
      type="button"
      className={styles.action}
      data-row-actions=""
      data-intent="neutral"
      aria-haspopup="menu"
      onClick={({ currentTarget, detail, clientX, clientY }) =>
        onOpen(
          currentTarget.closest<HTMLElement>('[data-swipe-row]')!,
          // No detail is a click from the keyboard or a screen reader.
          detail > 0 ? { x: clientX, y: clientY } : null,
        )
      }
    >
      <span className={styles.actionIcon} aria-hidden>
        <IoIosMore />
      </span>
      <span className={styles.actionLabel}>{t('listGroup.more')}</span>
    </button>
  );
}

// Only shown while it has focus from the keyboard. Screen readers find it
// after the content of the row.
function MoreButton({
  id,
  labelId,
  menuId,
  buttonRef,
  isOpen,
  isShown,
  onOpen,
}: {
  id: string;
  labelId: string;
  menuId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  isShown: boolean;
  onOpen: (row: HTMLElement) => void;
}) {
  const t = useText();
  return (
    <span className={styles.more}>
      <button
        ref={buttonRef}
        type="button"
        id={id}
        className={styles.moreButton}
        data-row-actions=""
        data-shown={isShown || undefined}
        // "Actions Kari Nordmann", from this name and the text of the row.
        aria-label={t('listGroup.actions')}
        aria-labelledby={`${id} ${labelId}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        // useConfirm also finds this button by it, to give focus back.
        aria-controls={isOpen ? menuId : undefined}
        onClick={(event) =>
          onOpen(event.currentTarget.closest<HTMLElement>('[data-swipe-row]')!)
        }
      >
        <IoIosMore aria-hidden />
      </button>
    </span>
  );
}
