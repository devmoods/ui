// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type TabProviderProps,
  type TabPanelProps as AriakitTabPanelProps,
  type TabListProps,
} from '@ariakit/react';
import { forwardRef, type ReactNode } from 'react';

import styles from './Tabs.module.scss';
import { cx, forwardRefWithAs } from './utils';

export interface TabsProps extends TabProviderProps {
  active: string | null | undefined;
}

export function Tabs({ active, ...props }: TabsProps) {
  return (
    <Ariakit.TabProvider selectOnMove={false} selectedId={active} {...props} />
  );
}

export const TabList = forwardRef<HTMLDivElement, TabListProps>(
  function TabList(props, ref) {
    return (
      <Ariakit.TabList
        ref={ref}
        {...props}
        className={cx(styles.list, props.className)}
      />
    );
  },
);

export interface TabProps {
  to: string;
  children?: ReactNode;
  className?: string;
}

export const Tab = forwardRefWithAs<TabProps, 'button'>(function Tab(
  { as: Component = 'button', ...props },
  ref,
) {
  return (
    <Ariakit.Tab
      id={props.to}
      ref={ref}
      className={cx(styles.tab, props.className)}
      render={<Component {...props} />}
    />
  );
});

export interface TabPanelProps extends AriakitTabPanelProps {
  id?: string;
  className?: string;
}

export const TabPanel = forwardRef<HTMLDivElement, TabPanelProps>(
  function TabPanel(props, ref) {
    const tab = Ariakit.useTabContext();
    if (!tab) throw new Error('TabPanel must be wrapped in a Tabs component');

    const tabIdFromStore = tab.useState('selectedId');
    const tabId = props.id ?? tabIdFromStore;

    return (
      <Ariakit.TabPanel
        ref={ref}
        tabId={tabId}
        {...props}
        className={cx(styles.panel, props.className)}
      />
    );
  },
);
