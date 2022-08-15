import { Menu, MenuButton, MenuItem, MenuList } from '@reach/menu-button';
import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { ButtonProps, useButtonStyles } from './Button';
import styles from './DropdownMenu.module.scss';
import { cx } from './utils';

export interface DropdownMenuItem {
  label: React.ReactNode;
  action: () => void;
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
  arrow = true
}: DropdownMenuProps) {
  const { className: buttonClassName } = useButtonStyles(buttonProps);
  return (
    <Menu>
      <MenuButton className={cx(styles.menuButton, buttonClassName)}>
        {label}
        {arrow && <IoIosArrowDown />}
      </MenuButton>
      <MenuList className={styles.list}>
        {items.map(({ action, label: itemLabel }, index) => (
          <MenuItem key={index} onSelect={action} className={styles.listItem}>
            {itemLabel}
          </MenuItem>
        ))}
      </MenuList>
    </Menu>
  );
}
