import { Menu } from '@headlessui/react';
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
  position?: 'left' | 'right';
}

export function DropdownMenu({
  items,
  label = 'Menu',
  buttonProps = {},
  arrow = true,
  position = 'right',
}: DropdownMenuProps) {
  const { className: buttonClassName, style } = useButtonStyles(buttonProps);
  return (
    <Menu as="div" className={styles.menu}>
      <div>
        <Menu.Button
          className={cx(styles.menuButton, buttonClassName)}
          style={style}
        >
          {label}
          {arrow && <IoIosArrowDown />}
        </Menu.Button>
      </div>

      <Menu.Items className={styles.list} data-position={position}>
        {items.map(({ action, label: itemLabel, selected }, index) => (
          <Menu.Item key={index}>
            <button onClick={action} className={styles.listItem}>
              {itemLabel} {selected && <IoIosCheckmark />}
            </button>
          </Menu.Item>
        ))}
      </Menu.Items>
    </Menu>
  );
}
