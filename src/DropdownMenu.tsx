import * as RadixDropdownMenu from '@radix-ui/react-dropdown-menu';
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
    <RadixDropdownMenu.Root>
      <RadixDropdownMenu.Trigger
        className={cx(styles.menuButton, buttonClassName)}
      >
        {label}
        {arrow && <IoIosArrowDown />}
      </RadixDropdownMenu.Trigger>

      <RadixDropdownMenu.Portal>
        <RadixDropdownMenu.Content className={styles.list}>
          {items.map(({ action, label: itemLabel }, index) => (
            <RadixDropdownMenu.Item
              key={index}
              onSelect={action}
              className={styles.listItem}
            >
              {itemLabel}
            </RadixDropdownMenu.Item>
          ))}
        </RadixDropdownMenu.Content>
      </RadixDropdownMenu.Portal>
    </RadixDropdownMenu.Root>
  );
}
