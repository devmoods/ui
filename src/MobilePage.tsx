import styles from './MobilePage.module.scss';

import {
  type MouseEvent,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useRef,
  useState,
} from 'react';
import { IoIosArrowBack, IoIosClose } from 'react-icons/io';

import { isEmptyNode } from './isEmptyNode';
import { getVisibleArea, OVER_KEYBOARD, watchVisibleArea } from './keyboard';
import { PullToRefresh } from './PullToRefresh';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx, useForkedRef, withAs } from './utils';
import { ViewActiveContext } from './viewActiveContext';

// A horizontal scrollbar also makes the visible part of the window a little
// lower. A keyboard is at least this tall.
const MIN_KEYBOARD = 40;

const CONTROLS =
  'a, button, input, label, select, textarea, summary, [role="button"]';

// What tells that the page has scrolled, and the attribute it gives the page.
const MARKS = [
  [styles.pageStart, 'data-scrolled'],
  [styles.titleEnd, 'data-title-gone'],
  [styles.pageEnd, 'data-more'],
] as const;

export interface MobilePageProps {
  /** The heading of the page. A long one is cut with "…" in the bar. */
  title: ReactNode;
  /** A small status line under the title. */
  subtitle?: ReactNode;
  /**
   * Starts the page with a large title that scrolls away, and then shows in
   * the bar. Only with `scroll="page"`. The one in the bar is only to look
   * at, so put buttons in `start` or `end`, and not in the title.
   */
  largeTitle?: boolean;
  /** Shows a button that goes back. Without it there is no button. */
  onBack?: () => unknown;
  /**
   * The picture and name of the button. `'close'` is for a page beside
   * another one. Default: `'back'`.
   */
  backIcon?: 'back' | 'close';
  /** More in the bar, before the title. */
  start?: ReactNode;
  /** More at the end of the bar, like buttons. */
  end?: ReactNode;
  /**
   * `'blur'` lets the content shine through the bar and the toolbar.
   * `'solid'` does not, for E Ink. Default: `'blur'`, but solid for a user
   * who asked for less transparency.
   */
  barAppearance?: 'blur' | 'solid';
  /**
   * How a tap on the title and `scrollPageToTop` move the page. `'smooth'` is
   * still instant for a user who asked for reduced motion. Use `'instant'` for
   * E Ink. Default: `'smooth'`.
   */
  scrollToTopBehavior?: 'smooth' | 'instant';
  /**
   * Stays at the bottom, over the keyboard and the home indicator. The end
   * of the content is never hidden behind it.
   */
  toolbar?: ReactNode;
  /**
   * Lets the user pull the page down to refresh it. Return a promise to keep
   * the spinner until it settles.
   */
  onRefresh?: () => unknown;
  /**
   * What scrolls. With `'content'` the page is as tall as its place, and the
   * content scrolls itself between the bar and the toolbar, like a terminal
   * or a chat. Default: `'page'`.
   */
  scroll?: 'page' | 'content';
}

interface Page {
  root: HTMLElement;
  /** `false` while another view in a navigation stack covers it. */
  active: boolean;
  scrollToTop: () => void;
}

// The pages in the document now, for `scrollPageToTop`.
const pages = new Set<Page>();

/**
 * A page on a phone, with a bar at the top, an optional large title and an
 * optional toolbar at the bottom. Use it as a view in a
 * `MobileNavigationStack`, as a whole page that scrolls with the window, or
 * in a column beside another page.
 */
export const MobilePage = withAs<MobilePageProps, 'section'>(
  function MobilePage({
    as: Component = 'section',
    title,
    subtitle,
    largeTitle = false,
    onBack,
    backIcon = 'back',
    start,
    end,
    barAppearance = 'blur',
    scrollToTopBehavior = 'smooth',
    toolbar,
    onRefresh,
    scroll = 'page',
    className,
    children,
    ref,
    ...props
  }) {
    const text = useText();
    // State, so the hooks start again when `as` gives another element.
    const [root, setRoot] = useState<HTMLElement | null>(null);
    const forkedRef = useForkedRef(ref, setRoot);
    const contentRef = useRef<HTMLDivElement>(null);
    const toolbarRef = useRef<HTMLDivElement>(null);

    const pageScrolls = scroll === 'page';
    const isLarge = largeTitle && pageScrolls;
    const hasToolbar = !isEmptyNode(toolbar);

    const box = useBox(root, pageScrolls);
    useScrollMarks(root, box, pageScrolls, isLarge);
    useBottom(root, toolbarRef, box, pageScrolls, hasToolbar);

    const scrollToTop = () => {
      // Looks for the box again, as a change in the CSS does not always tell.
      const area = pageScrolls
        ? (findBox(root!, pageScrolls) ?? window)
        : findScrollArea(contentRef.current!);
      if (area instanceof Element) {
        // A small step at once, so `useStickToEnd` lets go also when content
        // comes in before the smooth scroll has started. Setting `scrollTop`
        // is not at once with `scroll-behavior: smooth`.
        area.scrollBy({ top: -4, behavior: 'instant' });
      }
      const instant =
        scrollToTopBehavior === 'instant' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      area?.scrollTo({ top: 0, behavior: instant ? 'instant' : 'smooth' });
    };
    usePage(root, scrollToTop);

    useEffect(() => {
      if (
        process.env.NODE_ENV !== 'production' &&
        isLarge &&
        root?.querySelector(`.${styles.barTitle}`)?.querySelector(CONTROLS)
      ) {
        // oxlint-disable-next-line no-console
        console.warn(
          'MobilePage: with largeTitle, a button in the title does not work in the bar. Put it in start or end.',
        );
      }
    }, [root, isLarge]);

    const subtitleLine = !isEmptyNode(subtitle) && (
      <div className={styles.subtitle}>{subtitle}</div>
    );
    const heading = (
      <>
        <h1 className={styles.title}>{title}</h1>
        {subtitleLine}
      </>
    );

    return (
      <Component
        {...props}
        ref={forkedRef}
        className={cx(
          styles.root,
          pageScrolls ? styles.pageScrolls : styles.contentScrolls,
          box && styles.inBox,
          isLarge && styles.large,
          hasToolbar && styles.withToolbar,
          barAppearance === 'solid' && styles.solid,
          className,
        )}
        // Read by MobileTabBar. Something is right at the bottom of the page,
        // and must be right over the keyboard while the user types.
        data-dmk-page-bottom={hasToolbar || !pageScrolls ? '' : undefined}
      >
        {pageScrolls && <span className={styles.pageStart} aria-hidden />}
        <header className={styles.bar}>
          {onBack && (
            <button
              type="button"
              className={styles.back}
              data-icon={backIcon}
              aria-label={text(
                backIcon === 'close' ? 'close' : 'mobilePage.back',
              )}
              onClick={() => void onBack()}
            >
              {backIcon === 'close' ? <IoIosClose /> : <IoIosArrowBack />}
            </button>
          )}
          {!isEmptyNode(start) && <div className={styles.side}>{start}</div>}
          {/* A shortcut, like a tap on the status bar in iOS. The Home key
            does the same, so it is no button in the tab order. */}
          {/* oxlint-disable-next-line jsx_a11y/click-events-have-key-events, jsx_a11y/no-static-element-interactions */}
          <div
            className={styles.heading}
            onClick={(event) => {
              if (isOnText(event)) {
                scrollToTop();
              }
            }}
          >
            {isLarge ? (
              // Only to look at. The large title is the heading.
              <div className={styles.barTitle} inert>
                <div className={styles.title}>{title}</div>
                {subtitleLine}
              </div>
            ) : (
              heading
            )}
          </div>
          {!isEmptyNode(end) && <div className={styles.side}>{end}</div>}
        </header>
        {/* Always rendered, also without onRefresh, so the content is not
          mounted again when the app turns refreshing on. */}
        <PullToRefresh
          ref={contentRef}
          className={styles.content}
          disabled={!onRefresh}
          onRefresh={() => onRefresh?.()}
        >
          {isLarge && (
            <div className={styles.largeTitle}>
              <span className={styles.titleEnd} aria-hidden />
              {heading}
            </div>
          )}
          {children}
        </PullToRefresh>
        {hasToolbar && (
          <div ref={toolbarRef} className={styles.toolbar}>
            {toolbar}
          </div>
        )}
        {pageScrolls && <span className={styles.pageEnd} aria-hidden />}
      </Component>
    );
  },
);

/**
 * Scrolls the `MobilePage` that shows to the top, like a tap on the status
 * bar in iOS. With `scroll="content"` it scrolls the largest scroll area in
 * the page. With pages side by side it takes the one with focus, or else the
 * last one. A page that another view, a sheet or a dialog covers is left
 * alone. The page says how it moves, with `scrollToTopBehavior`.
 */
export function scrollPageToTop() {
  const shown = [...pages]
    .filter(({ root, active }) => active && isShown(root))
    .sort((a, b) =>
      a.root.compareDocumentPosition(b.root) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    );
  // The last one is also the inner one, for a page in a page.
  const withFocus = shown.filter(({ root }) =>
    root.contains(root.ownerDocument.activeElement),
  );
  (withFocus.at(-1) ?? shown.at(-1))?.scrollToTop();
}

// A view that is covered is inert, and so is the page under an open Modal or
// sheet of the library. A native modal <dialog> blocks the page without it.
// Safari has had checkVisibility since 17.4.
const isShown = (element: HTMLElement) =>
  !element.closest('[inert]') &&
  [...element.ownerDocument.querySelectorAll('dialog[open]')].every(
    (dialog) => dialog.contains(element) || !dialog.matches(':modal'),
  ) &&
  (element.checkVisibility?.({ visibilityProperty: true }) ??
    !element.closest('[hidden]'));

// Not on a control in the title. React also sends clicks in a menu that was
// opened from the title, but that is somewhere else in the page.
const isOnText = ({ target, currentTarget, defaultPrevented }: MouseEvent) => {
  const control = (target as Element).closest(CONTROLS);
  return (
    !defaultPrevented &&
    currentTarget.contains(target as Element) &&
    !(control && currentTarget.contains(control))
  );
};

function usePage(root: HTMLElement | null, scrollToTop: () => void) {
  const active = use(ViewActiveContext) !== false;

  // On each render, so it always has the last `scrollToTop`.
  useSafeLayoutEffect(() => {
    if (!root) {
      return;
    }
    const page = { root, active, scrollToTop };
    pages.add(page);
    return () => {
      pages.delete(page);
    };
  });
}

/**
 * The element around the page that gives it its height: what scrolls the
 * page, or with `scroll="content"` what cuts it. `null` when that is the
 * window.
 */
function useBox(root: HTMLElement | null, pageScrolls: boolean) {
  const [box, setBox] = useState<HTMLElement | null>(null);

  useSafeLayoutEffect(() => {
    if (!root) {
      return;
    }
    const update = () => setBox(findBox(root, pageScrolls));
    update();

    // A column can be a box only on a wide screen, or get its CSS late.
    window.addEventListener('resize', update);
    const sizes =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    const changes = new MutationObserver(update);
    if (root.parentElement) {
      sizes?.observe(root.parentElement);
      changes.observe(root.parentElement, {
        attributeFilter: ['class', 'style'],
      });
    }

    return () => {
      window.removeEventListener('resize', update);
      sizes?.disconnect();
      changes.disconnect();
    };
  }, [root, pageScrolls]);

  return box;
}

function findBox(root: HTMLElement, pageScrolls: boolean) {
  const isBox = pageScrolls ? /auto|scroll/ : /auto|scroll|hidden|clip/;
  const { body, documentElement: html } = root.ownerDocument;

  let element = parentOf(root);

  while (element && element !== html) {
    if (isBox.test(getComputedStyle(element).overflowY)) {
      // The window takes the overflow of body, unless html has its own.
      return element === body && getComputedStyle(html).overflowY === 'visible'
        ? null
        : element;
    }
    element = parentOf(element);
  }
  return null;
}

function parentOf(element: Element) {
  return (element.parentElement ??
    (element.getRootNode() as ShadowRoot).host) as HTMLElement | null;
}

/**
 * Marks the page when content is under the bar, when the large title is
 * gone and when there is more under the toolbar. The browser tells when an
 * element of 1px leaves the box, so nothing runs while the page scrolls, and
 * the marks are attributes, so React does not render.
 */
function useScrollMarks(
  root: HTMLElement | null,
  box: HTMLElement | null,
  pageScrolls: boolean,
  isLarge: boolean,
) {
  useEffect(() => {
    if (!root || !pageScrolls || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const marks = MARKS.flatMap(([mark, attribute]) =>
      [...root.querySelectorAll(`.${mark}`)]
        // Not those of a page in this page.
        .filter((element) => element.closest(`.${styles.root}`) === root)
        .map((element) => ({ element, attribute })),
    );

    // Measured against the box and not the screen, since a view in a stack
    // is outside the screen when it slides in.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const { target, isIntersecting, boundingClientRect: rect } = entry;
          const { attribute } = marks.find(
            ({ element }) => element === target,
          )!;
          // Only out over the top, or under the bottom for the end. A page
          // further down in the window is not scrolled.
          const isOut =
            attribute === 'data-more'
              ? rect.top >= (entry.rootBounds?.bottom ?? window.innerHeight) - 1
              : rect.bottom <= (entry.rootBounds?.top ?? 0) + 1;
          root.toggleAttribute(attribute, !isIntersecting && isOut);
        }
      },
      { root: box },
    );
    marks.forEach(({ element }) => observer.observe(element));

    return () => {
      observer.disconnect();
      marks.forEach(({ attribute }) => root.removeAttribute(attribute));
    };
  }, [root, box, pageScrolls, isLarge]);
}

/**
 * Keeps the bottom of the page over the keyboard, where it covers the page.
 * iOS puts the keyboard over the window and does not make it smaller. In a
 * box that has already made room for the keyboard, nothing is covered.
 */
function useBottom(
  root: HTMLElement | null,
  toolbarRef: RefObject<HTMLElement | null>,
  box: HTMLElement | null,
  pageScrolls: boolean,
  hasToolbar: boolean,
) {
  useSafeLayoutEffect(() => {
    if (!root || (pageScrolls && !hasToolbar)) {
      return;
    }

    const toolbar = toolbarRef.current;

    const update = () => {
      const place = pageScrolls ? box : root;
      // Null with pinch zoom, and in a web view that is hidden. A stack that
      // has made room can hear that iOS moves the page after this, and is
      // then not in place yet.
      const area = root.closest(`[${OVER_KEYBOARD}]`)
        ? null
        : getVisibleArea(window);
      let covered = 0;
      if (area) {
        const { top, height, windowHeight, windowTop } = area;
        const end = place
          ? place.getBoundingClientRect().bottom - windowTop
          : Infinity;
        covered = Math.round(Math.min(end, windowHeight) - top - height);
      }

      // Also when little or nothing of the page is covered, as iOS has moved it
      // up or the window got lower. The home indicator is behind the keyboard
      // then too. Not when the page ends above the keyboard.
      const isAtKeyboard =
        area !== null && area.covered >= MIN_KEYBOARD && covered >= -1;
      const keyboard = isAtKeyboard ? Math.max(0, covered) : 0;

      root.toggleAttribute('data-keyboard', isAtKeyboard);
      root.style.setProperty('--MobilePage-keyboard', `${keyboard}px`);
      root.style.setProperty(
        '--MobilePage-toolbar',
        `${toolbar?.offsetHeight ?? 0}px`,
      );
    };
    update();

    const stopWatching = watchVisibleArea(window, update);
    // The box can make room for the keyboard after the viewport changed. With
    // the border box, as the padding here depends on the keyboard.
    const sizes =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);

    for (const element of [pageScrolls ? box : root, toolbar]) {
      if (element) {
        sizes?.observe(element, { box: 'border-box' });
      }
    }

    return () => {
      stopWatching();
      sizes?.disconnect();
      root.removeAttribute('data-keyboard');
      root.style.removeProperty('--MobilePage-keyboard');
      root.style.removeProperty('--MobilePage-toolbar');
    };
  }, [root, toolbarRef, box, pageScrolls, hasToolbar]);
}

/** The largest area that scrolls up and down, not counting those inside it. */
function findScrollArea(content: HTMLElement) {
  let largest: Element | null = null;
  let size = 0;
  const queue: Element[] = [content];

  // The queue grows while the loop runs.
  for (const element of queue) {
    // Covered by something else in the page.
    if (element.matches('[inert]')) {
      continue;
    }

    const { clientHeight, clientWidth } = element;
    if (
      element.scrollHeight > clientHeight &&
      clientHeight > 0 &&
      /auto|scroll/.test(getComputedStyle(element).overflowY)
    ) {
      if (clientHeight * clientWidth > size) {
        size = clientHeight * clientWidth;
        largest = element;
      }
    } else {
      queue.push(...element.children);
    }
  }

  return largest;
}
