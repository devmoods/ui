import styles from './MobileNavigationStack.module.scss';

import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useRef,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { type SwipeDirection, useSwipeToClose } from './useSwipeToClose';
import { cx, withAs } from './utils';

export interface MobileNavigationStackProps {
  /** In order from the root to the current view. Use a stable, unique key per visit. */
  views: readonly { key: string; content: ReactNode }[];
  /** A completed edge swipe requests one pop. The app decides which views to keep. */
  onBack: () => void;
  /** Only enable in hosts without a native back gesture. */
  swipeBack?: boolean;
}

// The app owns history. In particular, changing the views for browser Back
// should neither request another pop nor start an animation.
export const MobileNavigationStack = withAs<MobileNavigationStackProps, 'div'>(
  function MobileNavigationStack({
    as: Component = 'div',
    views,
    onBack,
    swipeBack = false,
    className,
    ...props
  }) {
    const mounted = useRef(false);
    useSafeLayoutEffect(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
      };
    }, []);

    return (
      <Component {...props} className={cx(styles.root, className)}>
        {views.map(({ key, content }, index) => (
          <View
            key={key}
            mounted={mounted}
            active={index === views.length - 1}
            swipeBack={swipeBack && index > 0}
            onBack={onBack}
          >
            {content}
          </View>
        ))}
      </Component>
    );
  },
);

function View({
  active,
  mounted,
  swipeBack,
  onBack,
  children,
}: {
  active: boolean;
  mounted: RefObject<boolean>;
  swipeBack: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useSafeLayoutEffect(() => {
    if (!active || !mounted.current) {
      return;
    }
    const panel = panelRef.current!;
    const doc = panel.ownerDocument;
    // Leave focus in an outside control or a field that asked for autoFocus.
    if (
      doc.activeElement !== doc.body &&
      !doc.activeElement?.closest('[inert]')
    ) {
      return;
    }
    const target = lastFocus.current;
    if (target && panel.contains(target)) {
      target.focus({ preventScroll: true });
    }
    // A new view, or the control we came from is gone or disabled.
    if (!panel.contains(doc.activeElement)) {
      panel.focus({ preventScroll: true });
    }
  }, [active, mounted]);

  const enabled = active && swipeBack;
  const back = useRef(onBack);
  useSafeLayoutEffect(() => {
    back.current = onBack;
  });
  // Popping unmounts the panel. Let it finish sliding away first, unless
  // another navigation has already taken us away from this view.
  const pending = useRef<Animation | null>(null);
  useSafeLayoutEffect(
    () => () => {
      pending.current = null;
    },
    [enabled],
  );

  const swipe = useSwipeToClose({
    enabled,
    panelRef,
    directions: fromEdge,
    onClose() {
      const slide = panelRef
        .current!.getAnimations?.()
        .find(
          (animation) =>
            'transitionProperty' in animation &&
            animation.transitionProperty === 'transform',
        );
      if (!slide) {
        onBack();
        return;
      }
      pending.current = slide;
      const finish = () => {
        if (pending.current === slide) {
          pending.current = null;
          back.current();
        }
      };
      void slide.finished.then(finish, finish);
    },
  });

  return (
    <div
      ref={panelRef}
      className={styles.view}
      inert={!active}
      data-swipe-back={enabled || undefined}
      // A view can scroll even when it contains no controls.
      // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
      tabIndex={0}
      onFocusCapture={(event) => {
        if (event.currentTarget.contains(event.target)) {
          lastFocus.current = event.target;
        }
      }}
      {...(enabled && swipe)}
    >
      {children}
    </div>
  );
}

function fromEdge(event: PointerEvent<HTMLElement>): SwipeDirection[] {
  const { currentTarget: panel, clientX, pointerType } = event;
  const target = event.target as Element;
  // Events from portals also bubble through the React tree.
  if (pointerType !== 'touch' || !panel.contains(target)) {
    return [];
  }
  const rtl = getComputedStyle(panel).direction === 'rtl';
  const { left, right } = panel.getBoundingClientRect();
  if ((rtl ? right - clientX : clientX - left) > 28) {
    return [];
  }
  if (
    panel.querySelector(
      'dialog[open], [role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])',
    )
  ) {
    return [];
  }
  // A carousel owns both directions, even at the end of its scroll range.
  for (let node: Element | null = target; node; node = node.parentElement) {
    if (
      node.scrollWidth > node.clientWidth &&
      /auto|scroll/.test(getComputedStyle(node).overflowX)
    ) {
      return [];
    }
    if (node === panel) {
      break;
    }
  }
  return [rtl ? 'left' : 'right'];
}
