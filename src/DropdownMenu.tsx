import { Menu } from '@headlessui/react';
import * as React from 'react';
import { IoIosArrowDown } from 'react-icons/io/index.js';

import { type ButtonProps, useButtonStyles } from './Button';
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
      <div className={styles.menu}>
        <Menu.Button className={cx(styles.menuButton, buttonClassName)}>
          {label}
          {arrow && <IoIosArrowDown />}
        </Menu.Button>

        <Menu.Items className={styles.list}>
          {items.map(({ action, label: itemLabel }, index) => (
            <Menu.Item key={index}>
              <button onClick={action} className={styles.listItem}>
                {itemLabel}
              </button>
            </Menu.Item>
          ))}
        </Menu.Items>
      </div>
    </Menu>
  );
}
