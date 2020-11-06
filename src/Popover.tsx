import { Menu, MenuButton, MenuPopover } from '@reach/menu-button';
import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { Button, useButtonStyles } from './Button';
import styles from './DropdownMenu.module.scss';

type Item = {
  label: React.ReactNode;
  action: () => any;
};

type Props = {
  items?: Item[];
  label?: string;
  buttonProps?: React.ComponentProps<typeof Button>;
  arrow?: boolean;
  children?: React.ReactNode;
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
