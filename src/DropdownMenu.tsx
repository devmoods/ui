import * as Ariakit from '@ariakit/react';
import type * as React from 'react';
import { IoIosArrowDown, IoIosCheckmark } from 'react-icons/io/index.js';

import { type ButtonProps, useButtonStyles } from './Button';
import styles from './DropdownMenu.module.scss';
import { cx } from './utils';

export interface DropdownMenuItem {
  label: React.ReactNode;
  action: () => void;
  selected?: boolean;
}

export interface DropdownMenuProps {
  items: DropdownMenuItem[];
  label?: React.ReactNode;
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
        {items.map(({ action, label: itemLabel, selected }, index) => (
          <Ariakit.MenuItem
            key={index}
            onClick={action}
            className={styles.listItem}
          >
            {itemLabel} {selected && <IoIosCheckmark />}
          </Ariakit.MenuItem>
        ))}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}
