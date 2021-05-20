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

export interface ResponsiveSidebarAppLayoutProps {
  header: React.ReactNode;
  sidebar: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  maxWidth?: React.CSSProperties['maxWidth'];
  style?: React.CSSProperties;
}

export function ResponsiveSidebarAppLayout({
  header,
  sidebar,
  children,
  className,
  maxWidth,
  style
}: ResponsiveSidebarAppLayoutProps) {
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
      <div
        className={cx(styles.root, className, isMobile && styles.mobile)}
        style={{
          ['--max-width' as any]: maxWidth,
          ...style
        }}
      >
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
          <div className={styles.content}>{children}</div>
        </div>
      </div>
    </GlobalMenuContext.Provider>
  );
}

export interface ResponsiveSidebarAppHeaderProps {
  logo: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function ResponsiveSidebarAppHeader({
  logo,
  children,
  className,
  style
}: ResponsiveSidebarAppHeaderProps) {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  const isMobile = useResponsiveValue([true, false, false]);

  return (
    <Stack
      horizontal={[false, true, true]}
      justifyContent="space-between"
      alignItems="center"
      className={cx(styles.header, isMobile && styles.mobile, className)}
      style={style}
    >
      <Stack horizontal alignItems="center" justifyContent="space-between">
        {isMobile && (
          <HamburgerButton open={menu.value} onClick={menu.toggle} />
        )}
        {logo}
      </Stack>
      {children}
    </Stack>
  );
}
