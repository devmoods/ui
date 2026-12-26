import menuStyles from './DropdownMenu.module.scss';
import styles from './ListGroup.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  use,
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
import { OverlayPortal } from './OverlayPortal';
import { createRowSwipe, ownControl, type RowSwipe } from './rowSwipe';
import { ThemeScopeContext } from './themeScopeContext';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx } from './utils';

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

const findFull = (actions: readonly ListGroupItemAction[]) =>
  actions.find(({ fullSwipe, disabled }) => fullSwipe && !disabled);

interface MenuRequest {
  /** Where it was opened, from the corner of the row, so it scrolls along. */
  point: { x: number; y: number } | null;
  row: HTMLElement;
  returnFocus: HTMLElement | null;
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
  const [isShown, setIsShown] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [menu, setMenu] = useState<MenuRequest | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const swipe = useRef<RowSwipe | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);

  if (!hasActions && isMenuOpen) {
    setIsMenuOpen(false);
  }

  // The gesture outlives a render, so it reads the latest actions.
  const latest = useRef({ actions, haptic });
  useSafeLayoutEffect(() => {
    latest.current = { actions, haptic };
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

  const openMenu = (
    row: HTMLElement,
    point: { x: number; y: number } | null,
    returnFocus: HTMLElement | null,
  ) => {
    const { left, top } = row.getBoundingClientRect();

    swipe.current?.close();
    setMenu({
      row,
      point: point && { x: point.x - left, y: point.y - top },
      returnFocus,
    });
    setIsMenuOpen(true);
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
        if (!open && panel.current?.contains(focusedElement() ?? null)) {
          more.current?.focus({ preventScroll: true });
        }
        setIsOpen(open);
      },
      canFullSwipe: () => findFull(latest.current.actions) != null,
      onFullChange: (full) => {
        setIsFull(full);
        if (full) {
          latest.current.haptic('impact');
        }
      },
      onFullSwipe: () => findFull(latest.current.actions)?.onSelect(),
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

  // Portals in the row, and rows of a list in the row, send their events
  // here too.
  const isOwnEvent = (event: { currentTarget: Element; target: EventTarget }) =>
    (event.target as Element).closest('[data-swipe-row]') ===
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
          data-full={isFull || undefined}
          // On the way out they can not be pressed.
          inert={!isOpen}
        >
          {actions.map(
            ({ id, label, icon, intent = 'neutral', disabled, onSelect }) => (
              <button
                key={id}
                type="button"
                className={styles.action}
                data-row-actions=""
                data-intent={intent}
                data-expanded={(isFull && full?.id === id) || undefined}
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
        <RowMenu
          {...menu}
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

// Only shown while it has focus from the keyboard. Screen readers find it
// after the content of the row.
function MoreButton({
  id,
  labelId,
  buttonRef,
  isOpen,
  isShown,
  onOpen,
}: {
  id: string;
  labelId: string;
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
        onClick={(event) =>
          onOpen(event.currentTarget.closest<HTMLElement>('[data-swipe-row]')!)
        }
      >
        <IoIosMore aria-hidden />
      </button>
    </span>
  );
}

// The look of DropdownMenu, without its button. It is modal, as on a phone
// a tap outside must only close it, and not open the row under the finger.
function RowMenu({
  row,
  point,
  returnFocus,
  actions,
  labelledBy,
  isOpen,
  onOpenChange,
}: MenuRequest & {
  actions: readonly ListGroupItemAction[];
  labelledBy: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const themeScope = use(ThemeScopeContext);
  const escape = usePopupEscape();
  const store = Ariakit.useMenuStore({
    open: isOpen,
    setOpen: (open) => {
      escape.onOpenChange(open);
      onOpenChange(open);
    },
    placement: 'bottom-start',
  });
  const portalRoot = usePortalRoot(store);

  // The row, so the menu follows it in a list that scrolls.
  useSafeLayoutEffect(() => {
    store.setAnchorElement(row);
    store.setDisclosureElement(returnFocus);
    if (isOpen) {
      // Like a DropdownMenu: from the keyboard the first action has focus.
      store.setInitialFocus(point ? 'container' : 'first');
      store.setAutoFocusOnShow(true);
    }
  }, [store, row, returnFocus, point, isOpen]);

  return (
    <OverlayPortal value={portalRoot.root}>
      <Ariakit.Menu
        store={store}
        modal
        preventBodyScroll={false}
        backdrop={
          // Takes the tap outside, so the menu does not count on a click from
          // the page, which is inert. Escape closes it for the keyboard.
          // oxlint-disable-next-line jsx_a11y/click-events-have-key-events, jsx_a11y/no-static-element-interactions
          <div
            className={styles.menuBackdrop}
            onClick={() => onOpenChange(false)}
          />
        }
        className={cx(menuStyles.list, themeScope?.className)}
        style={themeScope?.style}
        portal={portalRoot.portal}
        fixed={portalRoot.fixed}
        lang={portalRoot.lang}
        hideOnEscape={escape.hideOnEscape}
        unmountOnHide
        gutter={point ? 4 : 8}
        // useHotkeys waits while it is open.
        data-dmk-modal=""
        aria-labelledby={labelledBy}
        getAnchorRect={() => {
          const { left, top, right, height } = row.getBoundingClientRect();
          if (point) {
            return {
              x: left + point.x,
              y: top + point.y,
              width: 0,
              height: 0,
            };
          }
          // The place of the button, 8px from the end of the row.
          const isRtl = getComputedStyle(row).direction === 'rtl';
          return {
            x: isRtl ? left + 8 : right - 52,
            y: top,
            width: 44,
            height,
          };
        }}
      >
        {actions.map(({ id, label, icon, intent, disabled, onSelect }) => (
          <Ariakit.MenuItem
            key={id}
            className={menuStyles.listItem}
            data-intent={intent === 'danger' ? 'danger' : 'none'}
            disabled={disabled}
            onClick={() => onSelect()}
          >
            {!isEmptyNode(icon) && (
              <span className={menuStyles.icon} aria-hidden>
                {icon}
              </span>
            )}
            {label}
          </Ariakit.MenuItem>
        ))}
      </Ariakit.Menu>
    </OverlayPortal>
  );
}
