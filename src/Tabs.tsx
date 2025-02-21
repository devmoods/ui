import styles from './Tabs.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type TabProviderProps,
  type TabPanelProps as AriakitTabPanelProps,
  type TabListProps,
} from '@ariakit/react';
import { type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface TabsProps extends TabProviderProps {
  active: string | null | undefined;
}

export function Tabs({ active, ...props }: TabsProps) {
  return (
    <Ariakit.TabProvider selectOnMove={false} selectedId={active} {...props} />
  );
}

export function TabList(props: TabListProps) {
  return (
    <Ariakit.TabList {...props} className={cx(styles.list, props.className)} />
  );
}

export interface TabProps {
  to: string;
  children?: ReactNode;
  className?: string;
}

export const Tab = withAs<TabProps, 'button'>(function Tab({
  as: Component = 'button',
  ref,
  children,
  ...props
}) {
  return (
    <Ariakit.Tab
      id={props.to}
      ref={ref}
      className={cx(styles.tab, props.className)}
      render={<Component {...props} />}
    >
      <span>{children}</span>
    </Ariakit.Tab>
  );
});

export interface TabPanelProps extends AriakitTabPanelProps {
  id?: string;
  className?: string;
}

export function TabPanel(props: TabPanelProps) {
  const tab = Ariakit.useTabContext();
  if (!tab) {
    throw new Error('TabPanel must be wrapped in a Tabs component');
  }

  const tabStoreState = Ariakit.useStoreState(tab);
  const tabId = props.id ?? tabStoreState.selectedId;

  return (
    <Ariakit.TabPanel
      tabId={tabId}
      {...props}
      className={cx(styles.panel, props.className)}
    />
  );
}
