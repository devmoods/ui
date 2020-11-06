import { Menu, MenuButton, MenuItem, MenuList } from '@reach/menu-button';
import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { ButtonProps, useButtonStyles } from './Button';
import styles from './DropdownMenu.module.scss';

export interface DropdownMenuItem {
  label: React.ReactNode;
  action: () => void;
}

export interface DropdownMenuProps {
  items: DropdownMenuItem[];
  label?: string;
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
      <MenuButton className={buttonClassName}>
        <div style={{ display: 'inline-flex', alignItems: 'center' }}>
          {label}
          {arrow && <IoIosArrowDown style={{ marginLeft: 4 }} />}
        </div>
      </MenuButton>
      <MenuList className={styles.list}>
        {items.map(({ action, label }, index) => (
          <MenuItem key={index} onSelect={action} className={styles.listItem}>
            {label}
          </MenuItem>
        ))}
      </MenuList>
    </Menu>
  );
}
