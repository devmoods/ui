import styles from './DropdownMenu.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type ComponentProps, type ReactNode } from 'react';
import { IoIosArrowDown, IoIosCheckmark } from 'react-icons/io';

import { type ButtonProps, useButtonStyles } from './Button';
import { cx } from './utils';

export interface DropdownMenuItem {
  label: ReactNode;
  action?: () => void;
  separator?: boolean;
  selected?: boolean;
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
  label = 'Menu',
  buttonProps = {},
  arrow = true,
}: DropdownMenuProps) {
  const {
    variant,
    intent,
    color,
    size,
    style,
    className,
    isPending: _isPending,
    ...restButtonProps
  } = buttonProps;
  const { className: buttonClassName, style: buttonStyle } = useButtonStyles({
    variant,
    intent,
    color,
    size,
    style,
    className,
  });

  return (
    <Ariakit.MenuProvider>
      <Ariakit.MenuButton
        {...restButtonProps}
        className={cx(styles.menuButton, buttonClassName)}
        style={buttonStyle}
      >
        <span className="dmk-text-with-icon">
          {label}
          {arrow && <IoIosArrowDown className="dmk-margin-left-xxs" />}
        </span>
      </Ariakit.MenuButton>

      <Ariakit.Menu className={styles.list}>
        {items.map(
          ({ action, label: itemLabel, selected, separator }, index) =>
            separator ? (
              <Ariakit.MenuSeparator key={index} className={styles.separator} />
            ) : (
              <Ariakit.MenuItem
                key={index}
                onClick={action}
                className={styles.listItem}
                disabled={!action}
              >
                {itemLabel} {selected && <IoIosCheckmark />}
              </Ariakit.MenuItem>
            ),
        )}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}
