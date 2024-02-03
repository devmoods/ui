import {
  createContext,
  useContext,
  type ReactNode,
  type CSSProperties,
} from 'react';

import { HamburgerButton } from './HamburgerButton';
import { Stack } from './Layout';
import styles from './ResponsiveSidebarApp.module.scss';
import { type UseBoolean, useBoolean } from './useBoolean';
import { usePrevious } from './usePrevious';
import { useResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { cx, forwardRefWithAs } from './utils';

const GlobalMenuContext = createContext<UseBoolean | null>(null);

export function useResponsiveSidebarAppLayoutGlobalSidebar() {
  const context = useContext(GlobalMenuContext);
  if (context == null) {
    throw new Error('MenuOpenContext not available');
  }
  return context;
}

export interface ResponsiveSidebarAppLayoutProps {
  header: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
  className?: string;
  maxWidth?: CSSProperties['maxWidth'];
  headerHeight?: CSSProperties['height'];
  style?: CSSProperties;
}

export function ResponsiveSidebarAppLayout({
  header,
  sidebar,
  children,
  className,
  maxWidth,
  headerHeight,
  style,
}: ResponsiveSidebarAppLayoutProps) {
  const isMobile = useResponsiveValue([true, false, false]);
  const menu = useBoolean(!isMobile);
  const prevMenu = usePrevious(menu.value);

  useSafeLayoutEffect(() => {
    if (!isMobile && !prevMenu) {
      menu.enable();
    } else if (isMobile && prevMenu) {
      menu.disable();
    }
  }, [isMobile, menu, prevMenu]);

  return (
    <GlobalMenuContext.Provider value={menu}>
      <div
        className={cx(styles.root, className, isMobile && styles.mobile)}
        style={{
          ['--max-width' as any]: maxWidth,
          ['--header-height' as any]: headerHeight,
          ...style,
        }}
      >
        {header}
        {isMobile && menu.value && (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div className={styles.overlay} onClick={menu.disable} />
        )}
        <aside
          className={cx(styles.sidebar, isMobile && styles.mobile)}
          data-open={menu.value}
        >
          {isMobile && (
            <Stack
              horizontal
              justifyContent="flex-end"
              className="dmk-margin-bottom-l"
            >
              <MenuButton />
            </Stack>
          )}

          {sidebar}
        </aside>

        <main
          className={cx(styles.contentContainer, isMobile && styles.mobile)}
        >
          <div className={styles.content}>{children}</div>
        </main>
      </div>
    </GlobalMenuContext.Provider>
  );
}

export interface ResponsiveSidebarAppHeaderProps {
  logo: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function MenuButton() {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  return <HamburgerButton open={menu.value} onClick={menu.toggle} />;
}

export function ResponsiveSidebarAppHeader({
  logo,
  children,
  className,
  style,
}: ResponsiveSidebarAppHeaderProps) {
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
        {isMobile && <MenuButton />}
        {logo}
      </Stack>
      {children}
    </Stack>
  );
}

interface ResponsiveSidebarAppSidebarMenuItemProps {}

export const ResponsiveSidebarAppSidebarMenuItem = forwardRefWithAs<
  ResponsiveSidebarAppSidebarMenuItemProps,
  'a'
>(function ResponsiveSidebarAppSidebarMenuItem(
  { as: Component = 'a', onClick, className, ...props },
  ref,
) {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  const isMobile = useResponsiveValue([true, false, false]);
  return (
    <Component
      ref={ref}
      {...props}
      className={cx(styles.sidebarMenuItem, className)}
      draggable={false}
      onClick={(e) => {
        onClick?.(e);

        if (e.defaultPrevented) {
          return;
        }

        if (isMobile) {
          menu.disable();
        }
      }}
    />
  );
});

interface ResponsiveSidebarAppSidebarHeadingProps {}

export const ResponsiveSidebarAppSidebarHeading = forwardRefWithAs<
  ResponsiveSidebarAppSidebarHeadingProps,
  'h3'
>(function ResponsiveSidebarAppSidebarHeading(
  { as: Component = 'h3', className, ...props },
  ref,
) {
  return (
    <Component
      ref={ref}
      {...props}
      className={cx(styles.sidebarSectionHeading, className)}
    />
  );
});
