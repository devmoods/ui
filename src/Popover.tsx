import React, { ReactNode, ComponentProps } from 'react';
import {
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  MenuPopover
} from '@reach/menu-button';
import styles from './DropdownMenu.module.css';
import { Button, useButtonStyles } from './Button';
import { IoIosArrowDown } from 'react-icons/io';

type Item = {
  label: ReactNode;
  action: () => any;
};

type Props = {
  items?: Item[];
  label?: string;
  buttonProps?: ComponentProps<typeof Button>;
  arrow?: boolean;
  children?: ReactNode;
};

export function Popover({
  items,
  label = 'Menu',
  buttonProps = {},
  arrow = true,
  children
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
      <MenuPopover className={styles.list}>{children}</MenuPopover>
    </Menu>
  );
}
