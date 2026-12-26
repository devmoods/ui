import menuStyles from './DropdownMenu.module.scss';
import styles from './ListGroup.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use } from 'react';

import { isEmptyNode } from './isEmptyNode';
import { type RowMenuProps } from './ListGroupActions';
import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx } from './utils';

/**
 * The look of `DropdownMenu`, without its button. It is modal, as on a phone
 * a tap outside must only close it, and not open the row under the finger.
 *
 * In its own file, as it is most of the size of a `ListGroup`. A list with
 * actions loads it with `import()`, see `ListGroupActions.tsx`.
 */
export function RowMenu({
  id,
  row,
  rowLeft,
  point,
  returnFocus,
  actions,
  labelledBy,
  isOpen,
  onOpenChange,
}: RowMenuProps) {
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
        id={id}
        store={store}
        modal
        preventBodyScroll={false}
        backdrop={
          // Takes the tap outside, so the menu does not count on a click from
          // the page, which is inert. Escape closes it for the keyboard.
          // oxlint-disable-next-line jsx_a11y/click-events-have-key-events, jsx_a11y/no-static-element-interactions
          <div
            className={styles.menuBackdrop}
            data-row-actions=""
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
        // A click here is not a click on the row, see ListGroupItem.
        data-row-actions=""
        aria-labelledby={labelledBy}
        getAnchorRect={() => {
          const { top, width, height } = row.getBoundingClientRect();
          const list = row.parentElement?.getBoundingClientRect();
          const left = (list?.left ?? 0) + rowLeft;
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
            x: isRtl ? left + 8 : left + width - 52,
            y: top,
            width: 44,
            height,
          };
        }}
      >
        {actions.map(({ id: key, label, icon, intent, disabled, onSelect }) => (
          <Ariakit.MenuItem
            key={key}
            className={menuStyles.listItem}
            data-intent={intent === 'danger' ? 'danger' : 'none'}
            disabled={disabled}
            onClick={() => {
              try {
                onSelect();
              } catch (error) {
                // Ariakit only hides the menu after a click that worked.
                store.hide();
                throw error;
              }
            }}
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
