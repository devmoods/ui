import styles from './ResponsiveSidebarApp.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  createContext,
  type ReactNode,
  type CSSProperties,
  type MouseEvent,
  startTransition,
  use,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { useClientOnly } from './ClientOnly';
import { HamburgerButton } from './HamburgerButton';
import { Stack } from './Layout';
import { PullToRefresh } from './PullToRefresh';
import { responsiveCss, responsiveToggle } from './responsiveCss';
import { isWebKit, toSafariColor } from './safariBars';
import { getToastRegions, toastRegionListeners } from './toastRegion';
import { type UseBoolean, useBoolean } from './useBoolean';
import { useIsStandalone } from './useIsStandalone';
import { type ResponsiveValue, useResponsiveValue } from './useResponsiveValue';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useSwipeToClose } from './useSwipeToClose';
import { useText } from './useText';
import { cx, toCssLength, withAs } from './utils';
import {
  ViewActiveContext,
  ViewPortalContext,
  useViewPortals,
} from './viewActiveContext';

const GlobalMenuContext = createContext<UseBoolean | null>(null);

// The header in the header slot gives its element to the layout, which
// hides it on scroll. Only the slot has it, so a header in the content, or
// the header of a layout inside this one, is left alone.
const HeaderContext = createContext<
  ((element: HTMLElement | null) => (() => void) | undefined) | null
>(null);

// Set on the header while it is scrolled away. See the CSS.
const SCROLLED_AWAY = 'data-scrolled-away';

// Set on the sidebar when the touch on it is a scroll or a swipe, until the
// next touch or key press. iOS Safari keeps `:active` on the item where the finger
// landed, so without it that item looks pressed all the way. See the CSS.
const DRAGGED = 'data-dragged';

// For the menu items: which item waits for its page, and how to close the
// menu from an item.
const MenuItemContext = createContext<{
  closingItem: string | null;
  closeFromItem: (item: string, waitForPage: boolean) => void;
} | null>(null);

// Phones get the menu that slides in. The CSS picks the layout with the
// `sidebar-mobile` toggle, so the server HTML is right on every screen.
const MOBILE: [boolean, boolean, boolean] = [true, false, false];
const MOBILE_TOGGLE = responsiveToggle('sidebar-mobile', MOBILE);

// The color Safari shows behind the notch for the header: the background of
// the first fixed or sticky element in the header slot. With no such
// element, or no color on it, Safari shows the page there, like at the
// bottom edge.
const PAGE_COLOR = 'var(--colors-surface)';
function safariHeaderColor(slot: HTMLElement) {
  const header = Array.from(slot.querySelectorAll('*')).find((element) =>
    ['fixed', 'sticky'].includes(getComputedStyle(element).position),
  );
  const color = header ? getComputedStyle(header).backgroundColor : '';
  return toSafariColor(color, PAGE_COLOR);
}

// Locks the page with an attribute and a rule in the CSS, not with
// `body.style`. A Modal opened from the menu saves the body style when it
// opens, and puts it back after it closes. When both close at once, that
// would bring back a lock the menu had already removed.
let pageLocks = 0;
function lockPage() {
  pageLocks += 1;
  document.body.setAttribute('data-dmk-scroll-lock', '');
  return () => {
    pageLocks -= 1;
    if (pageLocks === 0) {
      document.body.removeAttribute('data-dmk-scroll-lock');
    }
  };
}

// Keep the paths to the drawer, its portals and the toast regions open.
// Watch just the siblings on those paths. A new sibling next to a nested
// ToastProvider must not become a way into the page behind the drawer.
function blockOutsideMenu(
  panel: HTMLElement,
  overlay: HTMLElement,
  portals: Set<HTMLElement>,
) {
  const doc = panel.ownerDocument;
  // Keep the page's own inert state independent, including if React changes
  // it while the drawer is open. On older browsers React writes inert=""
  // so we can distinguish it from our inert="inert".
  const css =
    'inert' in doc.documentElement &&
    'interactivity' in doc.documentElement.style;
  const attribute = css ? 'data-dmk-menu-blocked' : 'inert';
  const blocked = new Set<Element>();
  const restore = (element: Element) => {
    if (element.getAttribute(attribute) === 'inert') {
      element.removeAttribute(attribute);
    }
    blocked.delete(element);
  };

  const observer = new MutationObserver(sync);
  function sync() {
    observer.disconnect();
    const keep = new Set<Element>([
      panel,
      overlay,
      ...portals,
      ...getToastRegions(panel),
    ]);
    const parents = new Set<Element>();

    for (const element of keep) {
      for (
        let parent = element.parentElement;
        parent && parent !== doc.documentElement && !keep.has(parent);
        parent = parent.parentElement
      ) {
        parents.add(parent);
      }
    }
    const outside = new Set<Element>();

    for (const parent of parents) {
      observer.observe(parent, { childList: true });
      for (const child of parent.children) {
        if (
          !parents.has(child) &&
          !keep.has(child) &&
          !child.matches(
            '[data-focus-trap], [data-safari-bar], script, style, link',
          )
        ) {
          outside.add(child);
        }
      }
    }
    for (const child of blocked) {
      if (!outside.has(child)) {
        restore(child);
      }
    }
    for (const child of outside) {
      if (!child.hasAttribute(attribute)) {
        child.setAttribute(attribute, 'inert');
        blocked.add(child);
      }
      if (!css) {
        // The page can release its own inert attribute without adding
        // or removing any children. Keep the drawer's block until close.
        observer.observe(child, { attributeFilter: ['inert'] });
      }
    }
  }

  // React can autofocus a new sibling before MutationObserver runs.
  const onFocus = (event: FocusEvent) => {
    if (!observer.takeRecords().length) {
      return;
    }
    sync();
    if (event.composedPath().some((node) => blocked.has(node as Element))) {
      panel.focus({ preventScroll: true });
    }
  };
  sync();
  toastRegionListeners.add(sync);
  doc.addEventListener('focusin', onFocus, true);
  return () => {
    toastRegionListeners.delete(sync);
    doc.removeEventListener('focusin', onFocus, true);
    observer.disconnect();
    blocked.forEach(restore);
  };
}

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
  /** The header height. Takes one value per screen size, like `['260px', '120px', '120px']`. */
  headerHeight?: ResponsiveValue<NonNullable<CSSProperties['height']>>;
  /**
   * On phones a `ResponsiveSidebarAppHeader` slides away while the page
   * scrolls down, and comes back when it scrolls up. Set to `false` to keep
   * it in place. Defaults to `true`.
   */
  hideHeaderOnScroll?: boolean;
  style?: CSSProperties;
  /**
   * Lets the user pull down at the top of the page to refresh it, when the
   * app runs from the home screen (see `useIsStandalone`). There the
   * browser has no reload button and no pull to refresh of its own. In a
   * browser tab it is always off. Defaults to `true`. While the page is
   * at the top, the browser waits for the page before a scroll starts, so
   * on a busy page that scroll can start late. Turn it off then.
   */
  pullToRefresh?: boolean;
  /**
   * Called when the user pulls to refresh. Return a promise to keep the
   * spinner until it settles. Reloads the page when left out.
   */
  onRefresh?: () => unknown;
}

const reloadPage = () => window.location.reload();

// How far the page must scroll up before the hidden header comes back. A
// small move, like a finger that rests on the screen, leaves it hidden.
const SHOW_HEADER_AFTER = 24;
// How many frames the page may stand still after the iOS page lock before
// the layout stops waiting for a scroll back. A smooth scroll moves each
// frame. Frames, not time, so a busy page does not stop the wait early.
const SETTLE_FRAMES_AFTER_LOCK = 20;

export function ResponsiveSidebarAppLayout({
  header,
  sidebar,
  children,
  className,
  maxWidth,
  headerHeight,
  hideHeaderOnScroll = true,
  style,
  pullToRefresh = true,
  onRefresh = reloadPage,
}: ResponsiveSidebarAppLayoutProps) {
  const isMobile = useResponsiveValue(MOBILE);
  const pullable = useIsStandalone() && pullToRefresh;
  const t = useText();
  // Before hydration the screen size is not known. The menu state is left
  // out, and the CSS shows the sidebar on large screens only.
  const isClient = useClientOnly();
  const menuState = useBoolean(!isMobile);
  // `toggle` opens or closes what the user sees. A menu link may still
  // close the menu in a transition (see `closeFromItem`). React runs that
  // update first, then the clicks after it again, so a toggle of the state
  // would turn the menu the user closed open again. The same function on
  // each render, so a saved one, like for a keyboard shortcut, still works.
  const shownRef = useRef(menuState.value);
  useSafeLayoutEffect(() => {
    shownRef.current = menuState.value;
  });
  const { enable, disable } = menuState;
  const toggle = useCallback(
    () => (shownRef.current ? disable() : enable()),
    [enable, disable],
  );
  const menu = useMemo(() => ({ ...menuState, toggle }), [menuState, toggle]);

  // Closed on phones when the screen size changes, also after hydration.
  // Always open on larger screens: only phones have a menu button, so it
  // could not be opened again there. Set while rendering, so the wrong
  // state is never shown, and content reads the state the sidebar shows.
  const [wasMobile, setWasMobile] = useState(isMobile);
  // The menu slides from the first time it opens, not before. Safari can
  // render the app before the CSS has loaded. The closed menu is then an
  // open one without styles, and with a transition it would slide away over
  // the page, and dim it, when the CSS is there.
  const [slides, setSlides] = useState(false);
  if (isMobile !== wasMobile) {
    setWasMobile(isMobile);
    if (isMobile) {
      menu.disable();
    }
  } else if (isMobile && menu.value && !slides) {
    setSlides(true);
  }
  if (!isMobile && !menu.value) {
    menu.enable();
  }
  // Release the page scroll lock and Escape handler when a view covers us.
  if (isMobile && menu.value && use(ViewActiveContext) === false) {
    menu.disable();
  }

  const sidebarRef = useRef<HTMLElement>(null);
  const { portals, registerPortal } = useViewPortals();
  const overlayRef = useRef<HTMLDivElement>(null);
  const headerSlotRef = useRef<HTMLDivElement>(null);
  const safariBarTopRef = useRef<HTMLDivElement>(null);
  const safariBarBottomRef = useRef<HTMLDivElement>(null);
  const isMobileMenuOpen = isMobile && menu.value;
  const closeMenu = menu.disable;

  // Routers like React Router and Next.js show the new page in a
  // transition. A tap on a menu link closes the menu in a transition too.
  // Transitions started in the same tap show together, so when the new
  // page waits for its code or data, the menu slides away over the new
  // page, not over the old one. Until then the tapped item looks pressed.
  // Only the last tapped item, so two waiting links do not both look
  // pressed. Other items, like a button that saves, close the menu at once,
  // so a slow action does not hold the menu open.
  const [closingItem, setClosingItem] = useState<string | null>(null);
  const closeFromItem = useCallback(
    (item: string, waitForPage: boolean) => {
      if (!waitForPage) {
        closeMenu();
        return;
      }
      setClosingItem(item);
      startTransition(() => {
        setClosingItem(null);
        closeMenu();
      });
    },
    [closeMenu],
  );
  const menuItemContext = useMemo(
    () => ({ closingItem, closeFromItem }),
    [closingItem, closeFromItem],
  );
  const swipeHandlers = useSwipeToClose({
    enabled: isMobileMenuOpen,
    onClose: closeMenu,
    panelRef: sidebarRef,
    overlayRef,
  });

  // The bars for iOS Safari follow the overlay as it fades in and out, and
  // while the menu is swiped. Safari reads their color only when a fixed
  // element is added or removed, so the top bar is put back in its place
  // after each change. Safari fades to each new color in 0.1s, so the steps
  // do not show. Starts when the overlay changes, and runs only while it
  // does.
  useSafeLayoutEffect(() => {
    const overlay = overlayRef.current;
    const top = safariBarTopRef.current;
    const bottom = safariBarBottomRef.current;
    if (!overlay || !top || !bottom || !isWebKit()) {
      return;
    }
    let frame = 0;
    let still = 0;
    let shown = '';
    const tick = () => {
      const computed = getComputedStyle(overlay);
      const progress = Math.round(100 * (parseFloat(computed.opacity) || 0));
      // Shown until the overlay is hidden at the end of the fade. Until
      // then the overlay covers the header where Safari looks, so Safari
      // would not find the header if the bars went earlier.
      const visible = computed.visibility !== 'hidden';
      const state = `${progress} ${visible}`;
      if (state === shown) {
        still += 1;
      } else {
        const wasVisible = top.hasAttribute('data-visible');

        for (const bar of [top, bottom]) {
          bar.style.setProperty('--safari-bar-progress', `${progress}%`);
          bar.toggleAttribute('data-visible', visible);
        }
        // Shown or hidden is an add or a remove already.
        if (wasVisible && visible) {
          top.parentNode!.insertBefore(top, top.nextSibling);
        }
        shown = state;
        still = 0;
      }
      // Goes on while a transition runs, also a slow one. Else it stops
      // after a few frames without change, like while a finger rests on
      // the menu. A new move starts it again. jsdom has no animations.
      const running = overlay.getAnimations?.().length > 0;
      frame = running || still < 10 ? requestAnimationFrame(tick) : 0;
    };

    const start = (records: MutationRecord[] = []) => {
      // The header can have its own background, from `style` or
      // `className`, and can change while the menu is open. Safari shows
      // it behind the notch when the bars go, so the top bar fades from
      // and to that color. Read when the menu opens or closes, and when a
      // swipe starts, not on each step.
      if (
        !frame ||
        records.some((record) => record.attributeName === 'data-open')
      ) {
        // The header slot is always rendered with the bars.
        top.style.setProperty(
          '--safari-bar-header',
          safariHeaderColor(headerSlotRef.current!),
        );
      }
      cancelAnimationFrame(frame);
      still = 0;
      tick();
    };
    const observer = new MutationObserver(start);
    observer.observe(overlay, { attributeFilter: ['data-open', 'style'] });
    // Bars that were kept, like in an <Activity> that was hidden while
    // they showed, are put right again. A new layout has none to show.
    if (top.hasAttribute('data-visible')) {
      start();
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [isMobile]);

  // The header, and whether it is scrolled away. In refs and an attribute,
  // not state, so scrolling does not render.
  const headerRef = useRef<HTMLElement | null>(null);
  const scrolledAwayRef = useRef(false);
  const setScrolledAway = useCallback((value: boolean) => {
    scrolledAwayRef.current = value;
    headerRef.current?.toggleAttribute(SCROLLED_AWAY, value);
  }, []);
  const registerHeader = useCallback((element: HTMLElement | null) => {
    if (!element) {
      return;
    }
    headerRef.current = element;
    element.toggleAttribute(SCROLLED_AWAY, scrolledAwayRef.current);
    return () => {
      element.removeAttribute(SCROLLED_AWAY);
      if (headerRef.current === element) {
        headerRef.current = null;
      }
    };
  }, []);

  // On phones the header slides away while the page scrolls down, and comes
  // back when it scrolls up, like the bars in Safari. The CSS keeps the
  // header while it has keyboard focus, or while a popup it opened is open,
  // like the menu. A layout effect, so it stops while a Suspense fallback
  // hides the layout, and starts again when it shows.
  useSafeLayoutEffect(() => {
    if (!isMobile || !hideHeaderOnScroll) {
      return;
    }

    const page = document.scrollingElement ?? document.documentElement;
    const maxTop = () => Math.max(0, page.scrollHeight - window.innerHeight);
    // iOS lets the page bounce past its ends. A bounce at the end would
    // look like a scroll up.
    const scrollTop = () => Math.max(0, Math.min(window.scrollY, maxTop()));
    let last = scrollTop();
    let down = false;
    // Where the page last turned, up or down.
    let turn = last;
    // Where the page is while it is locked, and on its way back after.
    let locked: number | null = null;
    // Frames in a row the page has not moved while it waits.
    let still = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const top = scrollTop();
      // Near the top there is room for the header, and the page under it
      // is empty. Read when needed, as the header can change height.
      const nearTop = () => top <= (headerRef.current?.offsetHeight ?? 0);

      // On iOS a Modal locks the page with a fixed body. The page jumps to
      // the top, and back when it closes, in one step or smoothly. Not a
      // scroll by the user, so the header stays as it was until the page
      // is back, or moves away from where it was.
      if (getComputedStyle(document.body).position === 'fixed') {
        locked = top;
        still = 0;
        return;
      }
      if (locked !== null) {
        // The page may be shorter now, like when the Modal removed a list.
        // When the lock ends, a smooth scroll back has not moved yet: wait
        // for it as long as the page has not moved away. A page that
        // stands still, like at the top when nothing scrolls it back, or a
        // smooth scroll stopped by a touch, is taken from where it is.
        const target = Math.min(last, maxTop());
        const waiting = Math.abs(target - top) <= Math.abs(target - locked);
        still = top === locked ? still + 1 : 0;
        if (waiting && top !== target && still < SETTLE_FRAMES_AFTER_LOCK) {
          locked = top;
          frame = requestAnimationFrame(update);
          return;
        }

        locked = null;
        still = 0;
        if (waiting) {
          last = top;
          turn = top;
          if (nearTop()) {
            setScrolledAway(false);
          }
          return;
        }
      }
      if (top === last) {
        return;
      }

      if (top > last !== down) {
        down = top > last;
        turn = last;
      }
      last = top;

      if (nearTop()) {
        setScrolledAway(false);
      } else if (down) {
        setScrolledAway(true);
      } else if (turn - top >= SHOW_HEADER_AFTER) {
        setScrolledAway(false);
      }
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    // A page that is not scrolled back after the lock, or can not go back
    // as far, sends no scroll event. Look again when the lock ends.
    const unlockObserver = new MutationObserver(() => {
      if (locked !== null) {
        onScroll();
      }
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    unlockObserver.observe(document.body, {
      attributeFilter: ['style', 'class'],
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      unlockObserver.disconnect();
      cancelAnimationFrame(frame);
      setScrolledAway(false);
    };
  }, [isMobile, hideHeaderOnScroll, setScrolledAway]);

  // Block the page before paint. Restore focus after React has finished
  // committing the close, or it can put focus back in the closed drawer.
  const openerRef = useRef<HTMLElement | null>(null);
  useSafeLayoutEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    openerRef.current = document.activeElement as HTMLElement | null;
    const menuPanel = sidebarRef.current!;
    menuPanel.focus({ preventScroll: true });
    return blockOutsideMenu(menuPanel, overlayRef.current!, portals);
  }, [isMobileMenuOpen, portals]);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }
    const previousFocus = openerRef.current;
    const menuPanel = sidebarRef.current!;
    const unlockPage = lockPage();

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return;
      }
      // Only Escape in the menu, or with focus nowhere. A modal opened from
      // the menu is outside it, and may leave Escape alone on purpose, like
      // a Modal without onDismiss or a Dialog that is saving.
      const menuElement = sidebarRef.current;
      const target = event.target;
      if (
        target === document.body ||
        target === document.documentElement ||
        (menuElement && event.composedPath().includes(menuElement))
      ) {
        // So it does not also close a native <dialog> around the page.
        event.preventDefault();
        closeMenu();
      }
    };
    // Listen on window so popups opened inside the drawer (which listen on
    // document) handle Escape and call preventDefault() first.
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unlockPage();
      window.removeEventListener('keydown', onKeyDown);
      // Only take focus back from the menu, or when it was lost. Focus that
      // moved on, like into a panel opened from the menu, stays there.
      const focused = document.activeElement;
      if (
        focused == null ||
        focused === document.body ||
        menuPanel.contains(focused)
      ) {
        previousFocus?.focus({ preventScroll: true });
      }
    };
  }, [isMobileMenuOpen, closeMenu]);

  return (
    <GlobalMenuContext value={menu}>
      <MenuItemContext value={menuItemContext}>
        <div
          className={cx(styles.root, className)}
          style={{
            ...MOBILE_TOGGLE,
            ['--max-width' as any]: toCssLength(maxWidth),
            ['--header-height' as any]:
              headerHeight == null
                ? undefined
                : responsiveCss(headerHeight, (height) => height),
            ...style,
          }}
        >
          {/* The open mobile menu covers the header and the page. Keep them
            out of reach of the keyboard and screen readers. */}
          <div ref={headerSlotRef} className={styles.headerSlot}>
            <HeaderContext value={registerHeader}>{header}</HeaderContext>
          </div>
          {isMobile && (
            // Stays in the page while closed, so it can fade in and out with
            // the menu.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
            <div
              ref={overlayRef}
              className={styles.overlay}
              data-open={menu.value}
              data-slides={slides || undefined}
              onClick={menu.disable}
              {...swipeHandlers}
            />
          )}
          <Ariakit.FocusTrapRegion
            enabled={isMobileMenuOpen}
            render={<aside ref={sidebarRef} />}
            className={styles.sidebar}
            role={isMobileMenuOpen ? 'dialog' : undefined}
            aria-modal={isMobileMenuOpen ? true : undefined}
            aria-label={isMobileMenuOpen ? t('sidebar.menu') : undefined}
            data-open={isClient ? menu.value : undefined}
            data-slides={slides || undefined}
            // A closed menu is off screen. Keep it out of the tab order.
            inert={isClient && !menu.value}
            tabIndex={-1}
            {...swipeHandlers}
            // An attribute, not state, so scrolling does not render.
            onPointerDownCapture={(e) => {
              if (e.isPrimary) {
                e.currentTarget.removeAttribute(DRAGGED);
              }
            }}
            // Space on a heading shows as pressed after a drag too.
            onKeyDownCapture={(e) => {
              e.currentTarget.removeAttribute(DRAGGED);
            }}
            // The browser took the touch to scroll.
            onPointerCancelCapture={(e) => {
              e.currentTarget.setAttribute(DRAGGED, '');
            }}
            // `useSwipeToClose` captures the pointer in the move that starts
            // a swipe. The `gotpointercapture` event comes first with the
            // next move, too late for a finger that then holds still.
            onPointerMove={(e) => {
              swipeHandlers.onPointerMove(e);

              if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
                e.currentTarget.toggleAttribute(DRAGGED, true);
              }
            }}
          >
            {(isMobile || !isClient) && (
              <Stack
                horizontal
                justifyContent="flex-end"
                className={cx(styles.mobileOnly, 'dmk-margin-bottom-l')}
              >
                <MenuButton />
              </Stack>
            )}

            <ViewPortalContext value={registerPortal}>
              {sidebar}
            </ViewPortalContext>
          </Ariakit.FocusTrapRegion>
          {isMobile && (
            // Give iOS Safari the colors for its bars at the top and bottom
            // of the screen while the menu is open: the menu behind the
            // notch, and the dimmed page behind the toolbar. They paint
            // nothing. See the CSS.
            <>
              <div
                ref={safariBarTopRef}
                className={cx(styles.safariBar, styles.safariBarTop)}
                data-safari-bar="top"
                aria-hidden="true"
              />
              <div
                ref={safariBarBottomRef}
                className={cx(styles.safariBar, styles.safariBarBottom)}
                data-safari-bar="bottom"
                aria-hidden="true"
              />
            </>
          )}

          {/* Always rendered, also while off, so the page is not mounted
            again when standalone mode is known after hydration. A
            PullToRefresh in the page takes the pull first. */}
          <PullToRefresh
            as="main"
            className={cx(styles.contentContainer, pullable && styles.pullable)}
            onRefresh={onRefresh}
            disabled={!pullable}
          >
            <div className={styles.content}>{children}</div>
          </PullToRefresh>
        </div>
      </MenuItemContext>
    </GlobalMenuContext>
  );
}

export interface ResponsiveSidebarAppHeaderProps {
  logo: ReactNode;
  /**
   * At the right end of the header, like a user menu or a dark mode switch.
   * On phones they stay on the row with the menu button and the logo. When
   * they do not fit, the logo is cut first. Then they share the room, and
   * each action wider than its share shrinks.
   */
  actions?: ReactNode;
  /**
   * Next to the logo on larger screens. On phones they go on a row under
   * the logo, so a taller `headerHeight` is needed there.
   */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

// `actions={show && <Account />}` gives `false`. Like no actions.
const hasContent = (node: ReactNode) =>
  node != null && node !== false && node !== '';

function MenuButton({ className }: { className?: string }) {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  // The server does not know the screen. The menu is closed on phones.
  const isClient = useClientOnly();
  const open = isClient && menu.value;
  return (
    <HamburgerButton open={open} onClick={menu.toggle} className={className} />
  );
}

export function ResponsiveSidebarAppHeader({
  logo,
  actions,
  children,
  className,
  style,
}: ResponsiveSidebarAppHeaderProps) {
  const isMobile = useResponsiveValue(MOBILE);
  const isClient = useClientOnly();
  const hasActions = hasContent(actions);
  // Lets the layout hide this header on scroll. Outside a layout's header
  // slot there is none.
  const registerHeader = use(HeaderContext);

  // The logo, children and actions have the same parents with and without
  // actions, so a search field keeps what the user typed when actions show
  // up, like after sign in. Without actions, the CSS leaves the boxes out
  // (`display: contents`). The children box is there even when they render
  // nothing, like an empty list. The CSS hides it then, and keeps the
  // header one row.
  const headerChildren = (
    <div key="children" className={styles.headerChildren}>
      {children}
    </div>
  );
  const headerActions = (
    <div key="actions" className={styles.headerActions}>
      {actions}
    </div>
  );

  return (
    <Stack
      // With actions, one row that wraps the children on phones (see the
      // CSS). Without, the children are stacked under the logo on phones.
      horizontal={hasActions ? true : [false, true, true]}
      justifyContent="space-between"
      alignItems="center"
      className={cx(styles.header, hasActions && styles.withActions, className)}
      style={style}
      ref={registerHeader ?? undefined}
    >
      <Stack
        horizontal
        alignItems="center"
        justifyContent={hasActions ? 'flex-start' : 'space-between'}
        className={styles.headerLogo}
      >
        {(isMobile || !isClient) && (
          <MenuButton className={styles.mobileOnly} />
        )}
        <span className={styles.logo}>{logo}</span>
      </Stack>
      {/* The CSS shows the actions on the row with the logo on phones, and
          the children under it. The tab order follows: on phones the
          actions come first. Keys keep their state when they move. */}
      {isMobile
        ? [headerActions, headerChildren]
        : [headerChildren, headerActions]}
    </Stack>
  );
}

interface ResponsiveSidebarAppSidebarMenuItemProps {}

// A link that opens in this tab. See `closeFromItem`. A new tab, a
// download or a click with a modifier key leaves this page as it is.
function changesThisPage(e: MouseEvent<HTMLElement>) {
  const element = e.currentTarget;
  const target = element.getAttribute('target');
  return (
    element.tagName === 'A' &&
    element.hasAttribute('href') &&
    !element.hasAttribute('download') &&
    (!target || target === '_self') &&
    e.button === 0 &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  );
}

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
  // Throws outside the layout, so the item context below is there.
  useResponsiveSidebarAppLayoutGlobalSidebar();
  const { closingItem, closeFromItem } = use(MenuItemContext)!;
  const isMobile = useResponsiveValue(MOBILE);
  const id = useId();
  return (
    <Component
      {...props}
      className={cx(styles.sidebarMenuItem, className)}
      data-closing={closingItem === id || undefined}
      draggable={false}
      onClick={(e) => {
        onClick?.(e);

        if (e.defaultPrevented) {
          return;
        }

        if (isMobile) {
          closeFromItem(id, changesThisPage(e));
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
