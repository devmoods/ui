// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type ReactNode } from 'react';
import { IoIosArrowDown, IoIosCheckmark } from 'react-icons/io/index.js';

import { type ButtonProps, useButtonStyles } from './Button';
import styles from './DropdownMenu.module.scss';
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
  buttonProps?: ButtonProps;
  arrow?: boolean;
}

export function DropdownMenu({
  items,
  label = 'Menu',
  buttonProps = {},
  arrow = true,
}: DropdownMenuProps) {
  const { className: buttonClassName, style: buttonStyle } =
    useButtonStyles(buttonProps);

  return (
    <Ariakit.MenuProvider>
      <Ariakit.MenuButton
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
