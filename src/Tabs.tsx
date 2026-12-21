import styles from './Tabs.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type TabProviderProps,
  type TabPanelProps as AriakitTabPanelProps,
  type TabListProps,
} from '@ariakit/react';
import {
  createContext,
  type ElementType,
  type ReactNode,
  useContext,
  useId,
} from 'react';

import { cx, withAs } from './utils';

export interface TabsProps extends Omit<TabProviderProps, 'setSelectedId'> {
  /**
   * The `to` of the selected tab, for controlled tabs. Leave it out, and
   * use `defaultSelectedId`, to let the tabs keep their own state.
   */
  active?: string | null;
  /**
   * Called with the `to` of the tab the user selects. It takes a state
   * setter as is: `setSelectedId={setTab}`.
   */
  setSelectedId?: (to: string) => void;
}

// The DOM ids of the tabs come from useId(), so two Tabs on one page, or a
// tab and its panel, never share an id. The `to` of a tab is the key that
// the app sees, in `active`, `setSelectedId` and the `id` of a TabPanel.
const TabsIdContext = createContext('');

// A `to` can be any text, like "My account". An id with a space breaks
// aria-labelledby and aria-controls, which are lists of ids. So every sign
// that is not a letter, digit or `-` is written as `_<hex>_`. `_` itself is
// too, so two different `to` never give the same id.
const encodeTo = (to: string) =>
  to.replace(
    /[^a-zA-Z0-9-]/g,
    (sign) => `_${sign.charCodeAt(0).toString(16)}_`,
  );

const decodeTo = (encoded: string) =>
  encoded.replace(/_([0-9a-f]+)_/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );

function useTabId() {
  const prefix = useContext(TabsIdContext);
  return (to: string) => prefix + encodeTo(to);
}

export function Tabs({
  active,
  selectedId = active,
  defaultSelectedId,
  setSelectedId,
  ...props
}: TabsProps) {
  const prefix = `${useId()}tab-`;
  const toId = (to: string | null | undefined) =>
    to == null ? to : prefix + encodeTo(to);

  return (
    <TabsIdContext.Provider value={prefix}>
      <Ariakit.TabProvider
        selectOnMove={false}
        {...props}
        selectedId={toId(selectedId)}
        defaultSelectedId={toId(defaultSelectedId)}
        setSelectedId={(id) => {
          // Ariakit does not set null itself, but the type allows it.
          /* c8 ignore next 3 */
          if (id == null) {
            return;
          }
          setSelectedId?.(decodeTo(id.slice(prefix.length)));
        }}
      />
    </TabsIdContext.Provider>
  );
}

export function TabList(props: TabListProps) {
  return (
    <Ariakit.TabList {...props} className={cx(styles.list, props.className)} />
  );
}

export interface TabProps {
  to: string;
  /**
   * A disabled tab can not be selected, and the arrow keys go past it. On
   * `as="a"` the `href` is left out, so it can not be opened in a new tab
   * either.
   */
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
}

export const Tab = withAs<TabProps, 'button'>(function Tab({
  as: Component = 'button',
  ref,
  children,
  to,
  disabled,
  className,
  ...props
}) {
  const toId = useTabId();
  // Ariakit stops a click, but a middle-click or Cmd+click would still
  // open the link.
  if (disabled && (Component as ElementType) === 'a') {
    delete (props as { href?: string }).href;
  }
  return (
    <Ariakit.Tab
      id={toId(to)}
      ref={ref}
      // Ariakit must know, so the arrow keys skip a disabled tab.
      disabled={disabled}
      className={cx(styles.tab, className)}
      // `to` is only for a component like a router link. On a button it
      // is not a valid attribute.
      render={
        <Component {...props} {...(typeof Component !== 'string' && { to })} />
      }
    >
      <span>{children}</span>
    </Ariakit.Tab>
  );
});

// No tabId: it is made from `id`, and the app does not know the DOM ids.
export interface TabPanelProps extends Omit<AriakitTabPanelProps, 'tabId'> {
  /** The `to` of the tab this panel belongs to. Without it, the panel shows
   * the content of the selected tab. */
  id?: string;
  className?: string;
}

export function TabPanel({ id, ...props }: TabPanelProps) {
  const toId = useTabId();
  const tab = Ariakit.useTabContext();
  if (!tab) {
    throw new Error('TabPanel must be wrapped in a Tabs component');
  }

  const tabStoreState = Ariakit.useStoreState(tab);
  const tabId = id != null ? toId(id) : tabStoreState.selectedId;

  return (
    <Ariakit.TabPanel
      {...props}
      tabId={tabId}
      className={cx(styles.panel, props.className)}
    />
  );
}
