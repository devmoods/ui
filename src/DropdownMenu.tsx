import styles from './DropdownMenu.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { use, type ComponentProps, type ReactNode } from 'react';
import { IoIosArrowDown, IoIosCheckmark } from 'react-icons/io';

import { Button, type ButtonProps } from './Button';
import { isEmptyNode } from './isEmptyNode';
import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { usePopupEscape, usePortalRoot } from './usePortalRoot';
import { useText } from './useText';
import { cx } from './utils';

export interface DropdownMenuItem {
  label: ReactNode;
  action?: () => void;
  separator?: boolean;
  /** Makes the item a choice with a check mark, read as checked or not
   * checked. Set it on every choice: `true` on the chosen ones, `false` on
   * the rest. Leave it out on plain actions. */
  selected?: boolean;
  /**
   * With `selected`: `'radio'` when only one of the choices can be
   * selected, like a sort order or a page size, and `'checkbox'` (the
   * default) when each can be turned on and off.
   */
  type?: 'checkbox' | 'radio';
  /** The menu stays open when the item is chosen, so the user can turn
   * on and off more choices in a row. */
  keepOpen?: boolean;
  /** An icon in front of the label. It is hidden from screen readers. */
  icon?: ReactNode;
  /** `danger` for actions that delete or can not be undone. */
  intent?: 'none' | 'danger';
  /** Shown, but can not be chosen. Items without `action` are disabled too. */
  disabled?: boolean;
}

export interface DropdownMenuProps {
  items: DropdownMenuItem[];
  label?: ReactNode;
  /** Props for the button that opens the menu, like `variant`, `size` and
   * `aria-label` for a button with only an icon. */
  buttonProps?: ButtonProps &
    Omit<ComponentProps<'button'>, keyof ButtonProps | 'children'>;
  arrow?: boolean;
}

export function DropdownMenu({
  items,
  label,
  buttonProps = {},
  arrow = true,
}: DropdownMenuProps) {
  const t = useText();
  const {
    className,
    disabled: isDisabled,
    isPending,
    ...restButtonProps
  } = buttonProps;

  // In a portal, the menu is not inside a ThemeScope in the DOM.
  const themeScope = use(ThemeScopeContext);
  const escape = usePopupEscape();
  const menu = Ariakit.useMenuStore({ setOpen: escape.onOpenChange });
  const portalRoot = usePortalRoot(menu);

  return (
    <Ariakit.MenuProvider store={menu}>
      <Ariakit.MenuButton
        // Pending, it does not open, but keeps focus (see Button).
        disabled={isDisabled || isPending}
        accessibleWhenDisabled={!isDisabled}
        render={
          <Button
            {...restButtonProps}
            disabled={isDisabled}
            isPending={isPending}
            className={cx(styles.menuButton, className)}
          />
        }
      >
        <span className="dmk-text-with-icon">
          {label === undefined ? t('dropdownMenu.label') : label}
          {arrow && <IoIosArrowDown className="dmk-margin-left-xxs" />}
        </span>
      </Ariakit.MenuButton>

      {/* Portaled, so a parent with overflow hidden (a Card, a table cell)
          does not cut the menu off. Inside a Modal or a <dialog> it goes
          into it (see usePortalRoot). */}
      <OverlayPortal value={portalRoot.root}>
        <Ariakit.Menu
          className={cx(styles.list, themeScope?.className)}
          style={themeScope?.style}
          portal={portalRoot.portal}
          fixed={portalRoot.fixed}
          lang={portalRoot.lang}
          hideOnEscape={escape.hideOnEscape}
          unmountOnHide
          gutter={8}
          shift={-8}
        >
          {items.map(
            (
              {
                action,
                label: itemLabel,
                selected,
                type = 'checkbox',
                keepOpen = false,
                separator,
                icon,
                intent: itemIntent = 'none',
                disabled,
              },
              index,
            ) =>
              separator ? (
                <Ariakit.MenuSeparator
                  // Items have no id, and labels can be elements.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={index}
                  className={styles.separator}
                />
              ) : (
                <Ariakit.MenuItem
                  // oxlint-disable-next-line react/no-array-index-key
                  key={index}
                  onClick={action}
                  hideOnClick={!keepOpen}
                  className={styles.listItem}
                  data-intent={itemIntent}
                  disabled={disabled || !action}
                  {...(selected !== undefined && {
                    role:
                      type === 'radio' ? 'menuitemradio' : 'menuitemcheckbox',
                    'aria-checked': selected,
                  })}
                >
                  {!isEmptyNode(icon) && (
                    <span className={styles.icon} aria-hidden>
                      {icon}
                    </span>
                  )}
                  {itemLabel} {selected && <IoIosCheckmark aria-hidden />}
                </Ariakit.MenuItem>
              ),
          )}
        </Ariakit.Menu>
      </OverlayPortal>
    </Ariakit.MenuProvider>
  );
}
