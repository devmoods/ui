import React, { ReactNode, ComponentProps } from 'react';
import { Menu, MenuButton, MenuItem, MenuList } from '@reach/menu-button';
import styles from './DropdownMenu.module.css';
import { Button, useButtonStyles } from './Button';
import { IoIosArrowDown } from 'react-icons/io';

type Item = {
  label: ReactNode;
  action: () => any;
};

type Props = {
  items: Item[];
  label?: string;
  buttonProps?: ComponentProps<typeof Button>;
  arrow?: boolean;
};

export function DropdownMenu({
  items,
  label = 'Menu',
  buttonProps = {},
  arrow = true
}: Props) {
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
