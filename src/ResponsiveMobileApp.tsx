import styles from './ResponsiveMobileApp.module.scss';

import {
  useEffect,
  useRef,
  type CSSProperties,
  type HTMLProps,
  type ReactNode,
} from 'react';

import { Stack } from './Layout';
import { PullToRefresh } from './PullToRefresh';
import { useIsStandalone } from './useIsStandalone';
import { cx, toCssLength, withAs } from './utils';

const reloadPage = () => window.location.reload();

export function ResponsiveMobileAppLayout({
  children,
  header,
  maxWidth,
  style,
  className,
  pullToRefresh = true,
  onRefresh = reloadPage,
}: {
  children: ReactNode;
  header: ReactNode;
  maxWidth?: CSSProperties['maxWidth'];
  style?: CSSProperties;
  className?: HTMLProps<HTMLDivElement>['className'];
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
}) {
  const pullable = useIsStandalone() && pullToRefresh;

  return (
    <div
      className={cx(styles.root, className)}
      style={{
        ['--max-width' as string]: toCssLength(maxWidth),
        ...style,
      }}
    >
      {header}
      <div className={styles.contentContainer} data-content-container>
        {/* Always rendered, also while off, so the page is not mounted
          again when standalone mode is known after hydration. A
          PullToRefresh in the page takes the pull first. */}
        <PullToRefresh
          as="main"
          className={styles.contentView}
          onRefresh={onRefresh}
          disabled={!pullable}
        >
          {children}
        </PullToRefresh>
      </div>
    </div>
  );
}

export function ResponsiveMobileAppHeader({
  title,
  children,
  height = 96,
}: {
  title: ReactNode;
  children: ReactNode;
  height?: number;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const headerCollapsedHeight = 40;
  const scrollThreshold = headerCollapsedHeight;

  // Use refs to avoid recreating values on every render
  const isVisible = useRef(false);
  const rafId = useRef<number | undefined>(undefined);

  useEffect(() => {
    // The title is always rendered, so the ref is set here.
    const titleElement = titleRef.current!;

    // Pre-compute scroll element reference
    const scrollElement = document.scrollingElement || document.documentElement;

    // Throttled scroll handler with RAF
    const onScroll = () => {
      // Cancel any pending RAF to prevent multiple updates
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
      }

      rafId.current = requestAnimationFrame(() => {
        const scrollTop = scrollElement.scrollTop;

        // Determine visibility state
        const shouldBeVisible = scrollTop >= scrollThreshold;

        // Only update DOM if state actually changed
        if (shouldBeVisible !== isVisible.current) {
          isVisible.current = shouldBeVisible;

          showTitle(titleElement, shouldBeVisible);
        }
      });
    };

    // Use passive listener for better scroll performance
    window.addEventListener('scroll', onScroll, { passive: true });

    onScroll();

    return () => {
      // Clean up event listener
      window.removeEventListener('scroll', onScroll);

      // Cancel any pending RAF
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
      }
    };
  }, [scrollThreshold]);

  return (
    <header
      className={styles.header}
      style={{ ['--header-height' as string]: `${height}px` }}
    >
      <div className={styles.navBar}>
        <ResponsiveMobileAppContentView className={styles.navBarContent}>
          <h1 ref={titleRef}>
            {/* Scrolls to the top, like a tap on the status bar in iOS. Out
                of the tab order while the title is hidden. */}
            <button
              type="button"
              tabIndex={-1}
              className={styles.titleButton}
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                })
              }
            >
              {title}
            </button>
          </h1>
          <Stack
            horizontal
            spacing="xs"
            justifyContent="flex-end"
            alignItems="center"
          >
            {children}
          </Stack>
        </ResponsiveMobileAppContentView>
      </div>

      <ResponsiveMobileAppContentView>
        <h1 className={styles.heading} aria-hidden>
          <span>{title}</span>
        </h1>
      </ResponsiveMobileAppContentView>
    </header>
  );
}

// Classes instead of state, so scrolling does not re-render.
function showTitle(titleElement: HTMLElement, visible: boolean) {
  titleElement.classList.toggle(styles.visible, visible);
  titleElement.querySelector('button')!.tabIndex = visible ? 0 : -1;
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface ResponsiveMobileAppContentViewProps {}

export const ResponsiveMobileAppContentView = withAs<
  ResponsiveMobileAppContentViewProps,
  'div'
>(function ResponsiveMobileAppContentView({
  as: Component = 'div',
  className,
  ...props
}) {
  return <Component {...props} className={cx(styles.contentView, className)} />;
});
