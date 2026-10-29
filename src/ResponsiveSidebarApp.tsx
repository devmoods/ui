import styles from './ResponsiveSidebarApp.module.scss';

import {
  createContext,
  type ReactNode,
  type CSSProperties,
  use,
  useEffect,
  useId,
  useRef,
} from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { HamburgerButton } from './HamburgerButton';
import { Stack } from './Layout';
import { type UseBoolean, useBoolean } from './useBoolean';
import { usePrevious } from './usePrevious';
import { useResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSwipeToClose } from './useSwipeToClose';
import { cx, toCssLength, withAs } from './utils';

const GlobalMenuContext = createContext<UseBoolean | null>(null);

export function useResponsiveSidebarAppLayoutGlobalSidebar() {
  const context = use(GlobalMenuContext);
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

  const sidebarRef = useRef<HTMLElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const isMobileMenuOpen = isMobile && menu.value;
  const closeMenu = menu.disable;
  const swipeHandlers = useSwipeToClose({
    enabled: isMobileMenuOpen,
    onClose: closeMenu,
    panelRef: sidebarRef,
    overlayRef,
  });

  // While the mobile menu is open: lock the page behind it, move focus into
  // the menu and close it on Escape. Focus goes back where it was on close.
  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebarRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus({ preventScroll: true });
    };
  }, [isMobileMenuOpen, closeMenu]);

  return (
    <GlobalMenuContext value={menu}>
      <div
        className={cx(styles.root, className, isMobile && styles.mobile)}
        style={{
          ['--max-width' as any]: toCssLength(maxWidth),
          ['--header-height' as any]: toCssLength(headerHeight),
          ...style,
        }}
      >
        {header}
        {isMobile && menu.value && (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div
            ref={overlayRef}
            className={styles.overlay}
            onClick={menu.disable}
            {...swipeHandlers}
          />
        )}
        <aside
          ref={sidebarRef}
          className={cx(styles.sidebar, isMobile && styles.mobile)}
          data-open={menu.value}
          // A closed menu is off screen. Keep it out of the tab order.
          inert={!menu.value}
          tabIndex={-1}
          {...swipeHandlers}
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
    </GlobalMenuContext>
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
  return (
    <HamburgerButton
      open={menu.value}
      onClick={menu.toggle}
      aria-label="Menu"
      aria-expanded={menu.value}
    />
  );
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

export const ResponsiveSidebarAppSidebarMenuItem = withAs<
  ResponsiveSidebarAppSidebarMenuItemProps,
  'a'
>(function ResponsiveSidebarAppSidebarMenuItem({
  as: Component = 'a',
  onClick,
  className,
  children,
  ...props
}) {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  const isMobile = useResponsiveValue([true, false, false]);
  return (
    <Component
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
    >
      <span>{children}</span>
    </Component>
  );
});

interface ResponsiveSidebarAppSidebarHeadingProps {}

export const ResponsiveSidebarAppSidebarHeading = withAs<
  ResponsiveSidebarAppSidebarHeadingProps,
  'h3'
>(function ResponsiveSidebarAppSidebarHeading({
  as: Component = 'h3',
  className,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.sidebarSectionHeading, className)}
    />
  );
});

export interface ResponsiveSidebarAppSidebarSectionProps {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function ResponsiveSidebarAppSidebarSection({
  title,
  children,
  defaultOpen = true,
  className,
}: ResponsiveSidebarAppSidebarSectionProps) {
  const isOpen = useBoolean(defaultOpen);
  const id = useId();
  const headerId = `${id}-header`;
  const contentId = `${id}-content`;

  return (
    <div className={className}>
      <ResponsiveSidebarAppSidebarHeading as="h3">
        <button
          type="button"
          id={headerId}
          className={styles.sidebarSectionHeader}
          onClick={isOpen.toggle}
          aria-expanded={isOpen.value}
          aria-controls={contentId}
        >
          {title}
          <IoIosArrowDown
            className={cx(styles.arrow, isOpen.value && styles.open)}
            aria-hidden="true"
          />
        </button>
      </ResponsiveSidebarAppSidebarHeading>
      {isOpen.value && (
        <div id={contentId} role="region" aria-labelledby={headerId}>
          {children}
        </div>
      )}
    </div>
  );
}
