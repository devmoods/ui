import * as React from 'react';

import HamburgerButton from './HamburgerButton';
import { Stack } from './Layout';
import styles from './ResponsiveSidebarApp.module.scss';
import { UseBoolean, useBoolean } from './useBoolean';
import { useResponsiveValue } from './useResponsiveValue';
import { cx } from './utils';

const GlobalMenuContext = React.createContext<UseBoolean | null>(null);

export function useResponsiveSidebarAppLayoutGlobalSidebar() {
  const context = React.useContext(GlobalMenuContext);
  if (context == null) {
    throw new Error('MenuOpenContext not available');
  }
  return context;
}

export function ResponsiveSidebarAppLayout({
  header,
  sidebar,
  mainContent
}: any) {
  const menu = useBoolean(true);
  const isMobile = useResponsiveValue([true, false, false]);

  React.useLayoutEffect(() => {
    if (!isMobile) {
      menu.enable();
    } else if (isMobile) {
      menu.disable();
    }
  }, [isMobile]);

  return (
    <GlobalMenuContext.Provider value={menu}>
      <div className={cx(styles.root, isMobile && styles.mobile)}>
        {header}
        <div className={cx(styles.contentContainer, isMobile && styles.mobile)}>
          <div
            className={cx(
              styles.sidebar,
              isMobile && styles.mobile,
              menu.value && styles.open
            )}
          >
            {sidebar}
          </div>
          <div className={styles.content}>{mainContent}</div>
        </div>
      </div>
    </GlobalMenuContext.Provider>
  );
}

export function ResponsiveSidebarAppHeader({ logo, rightElement }: any) {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  const isMobile = useResponsiveValue([true, false, false]);

  return (
    <Stack
      horizontal={[false, true, true]}
      justifyContent="space-between"
      alignItems="center"
      className={cx(styles.header, isMobile && styles.mobile)}
    >
      <Stack horizontal alignItems="center" justifyContent="space-between">
        {isMobile && (
          <HamburgerButton open={menu.value} onClick={menu.toggle} />
        )}
        {logo}
      </Stack>
      {rightElement}
    </Stack>
  );
}
