import styles from './ImageLightbox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type FocusEvent,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type PointerEvent,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  IoIosAdd,
  IoIosArrowBack,
  IoIosArrowForward,
  IoIosClose,
  IoIosRemove,
} from 'react-icons/io';

import { Backdrop } from './Backdrop';
import { Image } from './Image';
import {
  FIT,
  MAX_SCALE,
  type Point,
  type Zoom,
  type ZoomBox,
  clampZoom,
  doubleTapScale,
  isZoomed,
  maxScale,
  panBy,
  scaleAround,
  zoomAround,
} from './imageZoom';
import { isEmptyNode } from './isEmptyNode';
import { useModalStack } from './modalStack';
import { OverlayPortal } from './OverlayPortal';
import { ThemeScopeContext } from './themeScopeContext';
import { useCloseWatcher } from './useCloseWatcher';
import { useFormat } from './useFormat';
import { usePopupEscape, usePortalPlace } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx } from './utils';

// How far the finger must move before we decide on the swipe direction.
const START_DISTANCE = 10;
// A swipe this long, or a flick this fast, changes or closes the image.
const CHANGE_DISTANCE = 60;
const CLOSE_DISTANCE = 100;
const FLICK_VELOCITY = 0.5; // px per ms
const MIN_FLICK_DISTANCE = 20;
// While pulling to close, the image shrinks and the backdrop fades. They
// reach the end values at this distance.
const PULL_DISTANCE = 300;
const PULL_SCALE = 0.25;
const PULL_FADE = 0.7;
// How long the image takes to fly out after a pull. Matches the CSS.
const DISMISS_DURATION = 200;
// How long to wait after onClose before the image comes back, when the
// lightbox is still open. Long enough for a parent that closes it after a
// route change.
const RESTORE_DELAY = 500;
// The space between the image and the ones next to it. Matches the CSS.
const SLIDE_GAP = 16;
// How long the new image takes to slide into place after a swipe.
const SLIDE_DURATION = 300;
// A finger that stopped this long before it let go counts as still.
const STILL_TIME = 100;
// Two taps this close in time and place are a double-tap.
const DOUBLE_TAP_TIME = 300;
const DOUBLE_TAP_DISTANCE = 30;
// How much one click on a zoom button, or one key press, zooms.
const ZOOM_STEP = 2;
// How far an arrow key moves the zoomed image, as a part of the view.
const PAN_STEP = 0.25;
// How long the wheel must stop before the zoom buttons show the new zoom.
const WHEEL_COMMIT_DELAY = 150;
// Clicks this soon after a pinch come from its fingers, and are ignored.
const PINCH_CLICK_TIME = 400;

export interface ImageLightboxImage {
  src: string;
  /** What the image shows. Without it, the alt text is "Image 2 of 5". */
  alt?: string;
  /** Text shown under the image. */
  caption?: ReactNode;
  /** A small version of the image for the thumbnail strip. Uses `src` if not set. */
  thumbnail?: string;
}

export interface ImageLightboxProps {
  open: boolean;
  onClose(): void;

  /** The image URLs, or objects with alt text and a caption. */
  images: (string | ImageLightboxImage)[];
  currentImage: number;
  onImageChange: (index: number) => void;
  /** Show a strip of thumbnails at the bottom when there are many images. */
  thumbnails?: boolean;
  /**
   * Let the reader zoom in on the image: pinch, double-tap, the zoom
   * buttons, Ctrl with the mouse wheel, or the + - and 0 keys. While
   * zoomed, a drag or the arrow keys move the image. Off by default, so a
   * pinch zooms the page like in the rest of the app.
   */
  zoom?: boolean;
}

// A finger or mouse on the image, while zoom is on.
interface ZoomPointer {
  x: number;
  y: number;
  startX: number;
  startY: number;
  // On a button or the thumbnails. It only counts as a finger of a pinch.
  onControl: boolean;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  axis: 'x' | 'y' | null;
  // The latest sideways speed of the finger, in px per ms.
  lastX: number;
  lastTime: number;
  velocityX: number;
}

// The sizes for zooming, and the middle of the view on screen.
interface ViewBox extends ZoomBox {
  centerX: number;
  centerY: number;
}

// A point on screen, from the middle of the view.
function toView(
  point: { clientX: number; clientY: number },
  box: ViewBox,
): Point {
  return { x: point.clientX - box.centerX, y: point.clientY - box.centerY };
}

// Which way each arrow key moves a zoomed image. Right shows more of the
// right side, so the image moves left.
const PAN_KEYS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

function toImage(image: string | ImageLightboxImage): ImageLightboxImage {
  return typeof image === 'string' ? { src: image } : image;
}

function isEditable(element: HTMLElement) {
  return (
    element.isContentEditable ||
    element.closest('input, textarea, select, [contenteditable]') != null
  );
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ImageLightbox({
  open: openProp,
  onClose,
  images,
  currentImage,
  onImageChange,
  thumbnails = true,
  zoom: canZoom = false,
}: ImageLightboxProps) {
  const t = useText();
  const { formatNumber } = useFormat();
  const hasMany = images.length > 1;
  // Apps often mount a closed lightbox before the photos have loaded. With
  // no images it stays closed, and it closes if they are all removed.
  const hasImages = images.length > 0;
  const open = openProp && hasImages;
  // The images can change under an open lightbox, for example when the
  // open photo is deleted. Then show the nearest one, rather than crash.
  const shownIndex = Math.max(
    0,
    Math.min(Math.floor(currentImage) || 0, images.length - 1),
  );
  const image = hasImages ? toImage(images[shownIndex]) : null;
  // Inside a native <dialog> or [popover] the lightbox goes into it, so it
  // is not behind it. It keeps the language and the ThemeScope there.
  const place = usePortalPlace();
  const themeScope = use(ThemeScopeContext);
  // Escape that closes the lightbox does not also close a <dialog> around it.
  const escape = usePopupEscape();
  const dialog = Ariakit.useDialogStore({
    open,
    // Only Escape, a click outside and the close button change it, as
    // nothing in the lightbox opens it.
    setOpen: (value) => {
      escape.onOpenChange(value);
      onClose();
    },
  });
  // The dialog stays on screen for a moment after it closes. Keep the
  // thumbnails until then, or the image moves down as it fades out. Not
  // before it opens, so a closed lightbox does not render every thumbnail.
  const isMounted = Ariakit.useStoreState(dialog, 'mounted');
  const showThumbnails = isMounted && thumbnails && hasMany;
  const containerRef = useRef<HTMLDivElement>(null);
  const stack = useModalStack(open, containerRef);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const wasDragged = useRef(false);
  const dismissTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Updates the zoom buttons when the wheel stops, not on every step.
  const wheelTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Where the new image was on screen when a swipe changed to it.
  const slideFrom = useRef<{
    index: number;
    offset: number;
    velocity: number;
  } | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  // How the image is zoomed. Gestures change it with inline styles, so they
  // do not re-render. The state is only for the zoom buttons.
  const zoomRef = useRef<Zoom>(FIT);
  const [zoomView, setZoomView] = useState({ scale: 1, max: MAX_SCALE });
  // The fingers or mouse on the image, while zoom is on.
  const pointers = useRef(new Map<number, ZoomPointer>());
  // The sizes, measured when the first finger touches.
  const gestureBox = useRef<ViewBox | null>(null);
  // Set when a second finger touches, until all fingers are lifted. The
  // finger that is left only moves a zoomed image. It never swipes to
  // another image or closes the lightbox.
  const pinched = useRef(false);
  // The zoom, the point between the fingers and how far apart they were
  // when the pinch started. Each move is computed from this, not from the
  // move before, so steps that were cut off at fit size or the largest
  // zoom do not add up. It is also why a narrow image, which stays in the
  // middle until it is wider than the view, gets the spot between the
  // fingers back under them after that.
  const pinchStart = useRef<(Point & { zoom: Zoom; distance: number }) | null>(
    null,
  );
  // When the last finger of a pinch was lifted.
  const pinchEndTime = useRef(-Infinity);
  const lastTap = useRef<{ x: number; y: number; time: number } | null>(null);

  const measure = (): ViewBox => {
    const viewport = viewportRef.current;
    const rect = viewport?.getBoundingClientRect();
    return {
      imageWidth: imageRef.current?.offsetWidth ?? 0,
      imageHeight: imageRef.current?.offsetHeight ?? 0,
      viewWidth: viewport?.clientWidth ?? 0,
      viewHeight: viewport?.clientHeight ?? 0,
      centerX: rect ? rect.left + rect.width / 2 : 0,
      centerY: rect ? rect.top + rect.height / 2 : 0,
    };
  };

  // Tells the zoom buttons the new zoom, after a gesture has ended.
  const commitZoom = () => {
    const scale = zoomRef.current.scale;
    const max = maxScale(measure());
    setZoomView((view) =>
      view.scale === scale && view.max === max ? view : { scale, max },
    );
  };

  const setZoom = (next: Zoom, { animate = false, commit = true } = {}) => {
    zoomRef.current = next;
    const style = imageRef.current?.style;
    // Only the zoom: the image still fades in when it loads.
    if (animate) {
      style?.removeProperty('--ImageLightbox-zoom-duration');
    } else {
      style?.setProperty('--ImageLightbox-zoom-duration', '0s');
    }
    if (isZoomed(next)) {
      style?.setProperty(
        'transform',
        `translate(${next.x}px, ${next.y}px) scale(${next.scale})`,
      );
    } else {
      style?.removeProperty('transform');
    }
    containerRef.current?.toggleAttribute('data-zoomed', isZoomed(next));
    if (commit) {
      commitZoom();
    }
  };

  // Zooms around a point, or the middle of the view.
  const zoomBy = (factor: number, point: Point = { x: 0, y: 0 }) =>
    setZoom(zoomAround(zoomRef.current, factor, point, measure()), {
      animate: true,
    });

  const resetZoom = () => setZoom(FIT, { animate: true });

  // A new image, or a lightbox that opens again, starts at fit size. Not
  // when it closes, so the image does not jump while it fades out.
  // Turning `zoom` off also goes back to fit, so swipes work again.
  useSafeLayoutEffect(() => {
    if (!canZoom) {
      pointers.current.clear();
      pinched.current = false;
    }
    if (open) {
      setZoom(FIT);
      // Fingers that are still down go on with the sizes of the new image,
      // and a pinch starts again from fit size.
      if (pointers.current.size > 0) {
        gestureBox.current = measure();
        restartPinch(FIT);
      }
    }
  }, [open, shownIndex, image?.src, canZoom]);

  const handleWheel = (event: WheelEvent) => {
    if (!canZoom || isDismissing()) {
      return;
    }
    const box = measure();
    // Some mice scroll by lines or pages instead of px.
    const unit = [1, 16, box.viewHeight][event.deltaMode] ?? 1;
    const commitLater = () => {
      clearTimeout(wheelTimeout.current);
      wheelTimeout.current = setTimeout(commitZoom, WHEEL_COMMIT_DELAY);
    };
    // A pinch on a trackpad is a wheel with Ctrl.
    if (event.ctrlKey) {
      event.preventDefault();
      const delta = Math.max(-50, Math.min(50, event.deltaY * unit));
      setZoom(
        zoomAround(
          zoomRef.current,
          Math.exp(-delta / 100),
          toView(event, box),
          box,
        ),
        { commit: false },
      );
      commitLater();
    } else if (isZoomed(zoomRef.current)) {
      event.preventDefault();
      setZoom(
        panBy(zoomRef.current, -event.deltaX * unit, -event.deltaY * unit, box),
        // The zoom stays the same.
        { commit: false },
      );
    }
  };

  // Keeps a zoomed image inside the view when the screen turns, or when a
  // new image has loaded. Fingers that are still down go on with the new
  // sizes.
  const handleResize = () => {
    const box = measure();
    if (pointers.current.size > 0) {
      gestureBox.current = box;
    }
    if (isZoomed(zoomRef.current)) {
      setZoom(clampZoom(zoomRef.current, box));
    }
    restartPinch(zoomRef.current);
  };

  // Safari zooms the page with a pinch, even with `touch-action: none`.
  const handleGestureStart = (event: Event) => {
    if (canZoom) {
      event.preventDefault();
    }
  };

  const viewportEvents = useRef({
    handleWheel,
    handleResize,
    handleGestureStart,
  });
  useSafeLayoutEffect(() => {
    viewportEvents.current = { handleWheel, handleResize, handleGestureStart };
  });

  // The viewport mounts after the dialog opens, so listen from its ref.
  // React only adds wheel listeners that can not prevent the default.
  const observeViewport = useCallback((viewport: HTMLDivElement) => {
    viewportRef.current = viewport;
    const onWheel = (event: WheelEvent) =>
      viewportEvents.current.handleWheel(event);

    const onGestureStart = (event: Event) =>
      viewportEvents.current.handleGestureStart(event);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('gesturestart', onGestureStart);
    const observer = new ResizeObserver(() =>
      viewportEvents.current.handleResize(),
    );
    observer.observe(viewport);
    return () => {
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('gesturestart', onGestureStart);
      observer.disconnect();
      viewportRef.current = null;
    };
  }, []);

  // The image gets its size when it loads, also after it was changed.
  const observeImage = useCallback((element: HTMLImageElement) => {
    imageRef.current = element;
    const observer = new ResizeObserver(() =>
      viewportEvents.current.handleResize(),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      imageRef.current = null;
    };
  }, []);

  const imageAlt = (item: ImageLightboxImage, index: number) =>
    item.alt ??
    t('imageLightbox.image', { number: index + 1, total: images.length });

  const indexFrom = (delta: number) =>
    (shownIndex + delta + images.length) % images.length;

  // Buttons, keys and thumbnails change the image without a slide.
  const changeImage = (index: number) => {
    slideFrom.current = null;
    onImageChange(index);
  };

  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (e) => {
    e.stopPropagation();
    // Leave keys to fields in a caption, and to content that handled them.
    if (
      e.defaultPrevented ||
      isEditable(e.target as HTMLElement) ||
      // Alt+Left and the like are browser shortcuts, such as Back.
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      isDismissing()
    ) {
      return;
    }
    // Shift is often needed for +, so it is allowed here.
    const zoomKey = canZoom
      ? {
          '+': () => zoomBy(ZOOM_STEP),
          '=': () => zoomBy(ZOOM_STEP),
          '-': () => zoomBy(1 / ZOOM_STEP),
          '0': resetZoom,
        }[e.key]
      : undefined;
    if (zoomKey != null) {
      e.preventDefault();
      zoomKey();
      return;
    }
    if (e.shiftKey) {
      return;
    }
    // Arrow keys move a zoomed image, so all of it can be seen.
    const pan = isZoomed(zoomRef.current) ? PAN_KEYS[e.key] : undefined;
    if (pan != null) {
      e.preventDefault();
      const box = measure();
      setZoom(
        panBy(
          zoomRef.current,
          pan[0] * box.viewWidth * PAN_STEP,
          pan[1] * box.viewHeight * PAN_STEP,
          box,
        ),
        { animate: true },
      );
      return;
    }
    const index = {
      ArrowLeft: indexFrom(-1),
      ArrowRight: indexFrom(1),
      Home: 0,
      End: images.length - 1,
    }[e.key];
    if (index != null) {
      // Stops the browser from also scrolling the thumbnail strip.
      e.preventDefault();
      changeImage(index);
    }
  };

  // While the image flies out, the hidden buttons must not work, and
  // nothing may ask to close a second time.
  const isDismissing = () =>
    !!containerRef.current?.hasAttribute('data-dismissing');

  useCloseWatcher(open, containerRef, () => {
    if (!isDismissing()) {
      onClose();
    }
  });

  // Also the click a browser can make from a finger of a pinch, on a
  // button under it. Not a click from the keyboard, which has no detail.
  const blockClicks: MouseEventHandler<HTMLDivElement> = (event) => {
    const isFromPinch =
      event.detail > 0 &&
      (pinched.current ||
        performance.now() - pinchEndTime.current < PINCH_CLICK_TIME);
    if (isDismissing() || isFromPinch) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const handleClick: MouseEventHandler<HTMLDivElement> = (event) => {
    // The click that ends a swipe should not close the lightbox.
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }
    const target = event.target as HTMLElement;
    if (
      target === event.currentTarget ||
      target === trackRef.current ||
      target === stageRef.current
    ) {
      onClose();
    }
  };

  // Keeps the current thumbnail in the middle of the strip. It scrolls
  // smoothly when the image changes, and jumps there when the strip gets a
  // size, for example when the lightbox opens.
  const centerThumbnail = (smooth: boolean) => {
    const strip = stripRef.current;
    const thumbnail = strip?.children[shownIndex] as HTMLElement | undefined;
    if (strip == null || thumbnail == null) {
      return;
    }
    strip.scrollTo?.({
      left:
        thumbnail.offsetLeft +
        thumbnail.offsetWidth / 2 -
        strip.clientWidth / 2,
      behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant',
    });
    // Arrow keys on a thumbnail move focus along with the image.
    if (strip.contains(document.activeElement)) {
      thumbnail.focus({ preventScroll: true });
    }
  };
  const centerThumbnailRef = useRef(centerThumbnail);
  useSafeLayoutEffect(() => {
    centerThumbnailRef.current = centerThumbnail;
  });

  useSafeLayoutEffect(() => {
    if (open) {
      centerThumbnailRef.current(true);
    }
  }, [open, shownIndex]);

  // The element in the lightbox that last had focus, and if it was in the
  // thumbnail strip. Null until focus comes in, so it never takes focus by
  // itself.
  const lastFocus = useRef<{ element: Element; inStrip: boolean } | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    lastFocus.current = {
      element: event.target,
      inStrip: !!stripRef.current?.contains(event.target),
    };
  };
  // When photos are removed, the focused button can go with them, and the
  // browser puts focus on the body. Move it to the current thumbnail, so
  // arrow keys still work, or else to the close button. Focus that was
  // moved away on purpose, for example a field that blurs itself, is left
  // alone.
  useSafeLayoutEffect(() => {
    if (!open) {
      lastFocus.current = null;
      return;
    }
    const last = lastFocus.current;
    const active = document.activeElement;
    if (
      last == null ||
      last.element.isConnected ||
      (active != null && active !== document.body)
    ) {
      return;
    }
    const thumbnail = last.inStrip
      ? (stripRef.current?.children[shownIndex] as HTMLElement | undefined)
      : undefined;
    (thumbnail ?? closeButtonRef.current)?.focus({ preventScroll: true });
  });

  // The strip mounts after the dialog opens, so observe it from its ref.
  const observeStrip = useCallback((strip: HTMLDivElement) => {
    stripRef.current = strip;
    const observer = new ResizeObserver(() =>
      centerThumbnailRef.current(false),
    );
    observer.observe(strip);
    return () => {
      observer.disconnect();
      stripRef.current = null;
    };
  }, []);

  useEffect(
    () => () => {
      clearTimeout(dismissTimeout.current);
      clearTimeout(wheelTimeout.current);
    },
    [],
  );

  // When the last image is removed from an open lightbox, it closes. Tell
  // the parent, or it opens again by itself when an image is added. Not
  // when it was not open yet, as the images may still be loading.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !hasImages && openProp) {
      onClose();
    }
    wasOpen.current = open;
  }, [open, hasImages, openProp, onClose]);

  // After a swipe, the new image is now in the middle of the row. Move the
  // row so it is still where it was on screen, then let it slide to the
  // middle. This runs before the browser paints, so nothing jumps.
  useSafeLayoutEffect(() => {
    const from = slideFrom.current;
    slideFrom.current = null;
    const track = trackRef.current;
    if (from == null || from.index !== shownIndex || track == null) {
      return;
    }
    track.style.setProperty('transition', 'none');
    track.style.setProperty('transform', `translateX(${from.offset}px)`);
    // Makes the browser use this position before the transition starts.
    void track.offsetWidth;
    // Start at the speed of the finger, so the image does not jump ahead
    // or stop when it is let go. The start of a cubic-bezier curve has the
    // slope y1 / x1, in distance per duration.
    const speed = Math.max(0, -Math.sign(from.offset) * from.velocity);
    const slope = (speed * SLIDE_DURATION) / Math.max(1, Math.abs(from.offset));
    const x1 = Math.min(0.33, 1 / slope);
    const y1 = x1 * slope;
    track.style.setProperty(
      'transition',
      `transform ${SLIDE_DURATION}ms cubic-bezier(${x1.toFixed(3)}, ${y1.toFixed(3)}, 0.3, 1)`,
    );
    track.style.removeProperty('transform');
  }, [shownIndex]);

  // Moves the images with inline styles while dragging, so it does not
  // re-render. A sideways swipe moves the row of images, so the next one
  // comes in. Pulling up or down moves only the image, shrinks it, fades
  // the backdrop and hides the buttons.
  const setDrag = (dx: number, dy: number, pulling: boolean) => {
    if (!pulling) {
      trackRef.current?.style.setProperty('transition', 'none');
      trackRef.current?.style.setProperty('transform', `translateX(${dx}px)`);
      return;
    }
    const stage = stageRef.current?.style;
    const backdrop = backdropRef.current?.style;
    const progress = Math.min(1, Math.abs(dy) / PULL_DISTANCE);
    stage?.setProperty('transition', 'none');
    stage?.setProperty(
      'transform',
      `translate(${dx}px, ${dy}px) scale(${1 - progress * PULL_SCALE})`,
    );
    backdrop?.setProperty('transition', 'none');
    backdrop?.setProperty('opacity', `${1 - progress * PULL_FADE}`);
    containerRef.current?.setAttribute('data-pulling', '');
  };

  const resetDrag = () => {
    trackRef.current?.style.removeProperty('transition');
    trackRef.current?.style.removeProperty('transform');
    stageRef.current?.style.removeProperty('transition');
    stageRef.current?.style.removeProperty('transform');
    backdropRef.current?.style.removeProperty('transition');
    backdropRef.current?.style.removeProperty('opacity');
    containerRef.current?.removeAttribute('data-pulling');
  };

  // Lets the image fly out in the direction of the pull, then closes.
  const dismiss = (dx: number, dy: number) => {
    if (prefersReducedMotion()) {
      resetDrag();
      onClose();
      return;
    }
    const progress = Math.min(1, Math.abs(dy) / PULL_DISTANCE);
    const stage = stageRef.current?.style;
    stage?.removeProperty('transition');
    stage?.setProperty(
      'transform',
      `translate(${dx}px, ${dy + Math.sign(dy) * window.innerHeight}px) scale(${1 - progress * PULL_SCALE})`,
    );
    backdropRef.current?.style.removeProperty('transition');
    backdropRef.current?.style.setProperty('opacity', '0');
    containerRef.current?.setAttribute('data-dismissing', '');
    dismissTimeout.current = setTimeout(() => {
      try {
        onClose();
      } finally {
        // The parent may keep the lightbox open, for example to ask first or
        // when onClose throws. Bring the image back so the lightbox can be
        // used again. When it closes, the effect below clears this timer.
        dismissTimeout.current = setTimeout(() => {
          resetDrag();
          containerRef.current?.removeAttribute('data-dismissing');
        }, RESTORE_DELAY);
      }
    }, DISMISS_DURATION);
  };

  // The dialog stays visible for a moment while it closes, so the image
  // stays where it flew to. Put it back when the lightbox opens again.
  useSafeLayoutEffect(() => {
    if (open) {
      resetDrag();
      containerRef.current?.removeAttribute('data-dismissing');
      return;
    }
    clearTimeout(dismissTimeout.current);
    clearTimeout(wheelTimeout.current);
    gesture.current = null;
    pointers.current.clear();
    pinched.current = false;
    lastTap.current = null;
  }, [open]);

  // The point between the first two fingers, and how far apart they are.
  const pinchPoint = (box: ViewBox) => {
    const [a, b] = pointers.current.values();
    return {
      ...toView({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }, box),
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  };

  // Starts the pinch again from `zoom` and where the fingers are now: when
  // the fingers, the image or the sizes change.
  const restartPinch = (zoom: Zoom) => {
    const box = gestureBox.current;
    pinchStart.current =
      pointers.current.size > 1 && box != null
        ? { zoom, ...pinchPoint(box) }
        : null;
  };

  // Handles a finger or mouse while zoom is on. Returns true when it was
  // used for zoom, so it must not swipe.
  const zoomPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const pointer = pointers.current.get(e.pointerId);
    const box = gestureBox.current;
    if (pointer == null || box == null) {
      return false;
    }
    // Every move is recorded, also during a swipe, so a pinch that starts
    // later begins from where the fingers really are.
    const last = { x: pointer.x, y: pointer.y };
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    if (pointers.current.size > 1) {
      const start = pinchStart.current;
      // Fingers that started on the same spot have no distance to compare
      // with, so start from where they are now.
      if (start == null || start.distance === 0) {
        restartPinch(zoomRef.current);
        return true;
      }
      const now = pinchPoint(box);
      const zoom = scaleAround(
        start.zoom,
        now.distance / start.distance,
        start,
        box,
        now,
      );
      setZoom(clampZoom(zoom, box), { commit: false });
      return true;
    }
    // One finger on a button only moves the image after a pinch.
    if (!pinched.current && (pointer.onControl || !isZoomed(zoomRef.current))) {
      return false;
    }
    // A zoomed image follows the finger once it has moved a little, so a
    // tap does not move it.
    let from = last;
    if (!wasDragged.current) {
      if (
        Math.hypot(e.clientX - pointer.startX, e.clientY - pointer.startY) <
        START_DISTANCE
      ) {
        return true;
      }
      from = { x: pointer.startX, y: pointer.startY };
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    if (isZoomed(zoomRef.current)) {
      setZoom(
        panBy(zoomRef.current, e.clientX - from.x, e.clientY - from.y, box),
        { commit: false },
      );
    }
    return true;
  };

  const zoomPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) {
      return;
    }
    if (pointers.current.size > 0) {
      // With three fingers, lifting one of the first two makes a new pair.
      restartPinch(zoomRef.current);
      return;
    }
    const wasPinched = pinched.current;
    pinched.current = false;
    if (wasPinched) {
      pinchEndTime.current = performance.now();
    }
    commitZoom();
    if (
      e.type !== 'pointerup' ||
      wasPinched ||
      wasDragged.current ||
      e.target !== imageRef.current
    ) {
      return;
    }
    // A double-tap on the image zooms in on that spot, or back to fit.
    const time = performance.now();
    const last = lastTap.current;
    if (
      last == null ||
      time - last.time > DOUBLE_TAP_TIME ||
      Math.hypot(e.clientX - last.x, e.clientY - last.y) > DOUBLE_TAP_DISTANCE
    ) {
      lastTap.current = { x: e.clientX, y: e.clientY, time };
      return;
    }
    lastTap.current = null;
    if (isZoomed(zoomRef.current)) {
      resetZoom();
      return;
    }
    const box = measure();
    setZoom(zoomAround(FIT, doubleTapScale(box), toView(e, box), box), {
      animate: true,
    });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // A new touch or click is not a finger of the pinch before, so the
    // click it makes counts.
    if (e.isPrimary) {
      pinchEndTime.current = -Infinity;
    }
    if (isDismissing()) {
      return;
    }
    const target = e.target as HTMLElement;
    // Leave the buttons alone, so taps on them work as normal. The
    // thumbnail strip scrolls by itself. With zoom, a finger on one still
    // counts as a finger of a pinch, see zoomPointerMove.
    const isOnControl =
      !!target.closest('button') || !!stripRef.current?.contains(target);
    if (!canZoom && isOnControl) {
      return;
    }
    if (canZoom) {
      // The first finger of a new touch. Forget fingers that were never
      // lifted, for example when the browser lost them.
      if (e.isPrimary) {
        pointers.current.clear();
        pinched.current = false;
        gestureBox.current = measure();
      } else if (isOnControl && pointers.current.size === 0) {
        return;
      }
      pointers.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        onControl: isOnControl,
      });
      if (pointers.current.size > 1) {
        // A second finger starts a pinch, and stops a swipe or a pull.
        if (gesture.current != null) {
          gesture.current = null;
          resetDrag();
        }
        pinched.current = true;
        // A third finger does not change the pinch.
        if (pointers.current.size === 2) {
          restartPinch(zoomRef.current);
        }
        wasDragged.current = true;
        lastTap.current = null;
        return;
      }
    }
    if (!e.isPrimary || isOnControl) {
      return;
    }
    wasDragged.current = false;
    // A zoomed image moves with the finger instead, see zoomPointerMove.
    if (isZoomed(zoomRef.current)) {
      return;
    }
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axis: null,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (canZoom && zoomPointerMove(e)) {
      return;
    }
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;

    const time = performance.now();
    if (time > current.lastTime) {
      // Mostly the newest speed, smoothed a little.
      const velocity = (e.clientX - current.lastX) / (time - current.lastTime);
      current.velocityX = 0.7 * velocity + 0.3 * current.velocityX;
      current.lastX = e.clientX;
      current.lastTime = time;
    }

    if (current.axis == null) {
      if (Math.abs(dx) < START_DISTANCE && Math.abs(dy) < START_DISTANCE) {
        return;
      }
      current.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      // With one image there is nothing to swipe to.
      if (current.axis === 'x' && !hasMany) {
        gesture.current = null;
        // Still a drag, so it is not a tap of a double-tap.
        wasDragged.current = true;
        return;
      }
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    // A pull follows the finger freely. A swipe stays on its line.
    setDrag(dx, dy, current.axis === 'y');
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    zoomPointerEnd(e);
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    gesture.current = null;
    if (current.axis == null) {
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;
    const duration = Math.max(1, performance.now() - current.startTime);
    const distance = current.axis === 'x' ? dx : dy;
    const isFlick =
      Math.abs(distance) >= MIN_FLICK_DISTANCE &&
      Math.abs(distance) / duration >= FLICK_VELOCITY;

    if (current.axis === 'x') {
      // Springs back, unless the image changes. Then the effect below
      // lets the new image slide in from where it is.
      resetDrag();
      if (Math.abs(distance) >= CHANGE_DISTANCE || isFlick) {
        const delta = distance < 0 ? 1 : -1;
        const width = trackRef.current!.offsetWidth + SLIDE_GAP;
        const isStill = performance.now() - current.lastTime > STILL_TIME;
        slideFrom.current = {
          index: indexFrom(delta),
          offset: dx + delta * width,
          velocity: isStill ? 0 : current.velocityX,
        };
        onImageChange(indexFrom(delta));
      }
    } else if (Math.abs(distance) >= CLOSE_DISTANCE || isFlick) {
      dismiss(dx, dy);
    } else {
      // Springs back.
      resetDrag();
    }
  };

  const onPointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    // A cancelled pinch keeps the zoom it had.
    zoomPointerEnd(e);
    gesture.current = null;
    resetDrag();
  };

  // "200%", or "200 %" in Norwegian.
  const zoomPercent = formatNumber(zoomView.scale, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  return (
    <>
      {place.needsMarker && <template ref={place.marker} />}
      {place.found && (
        <OverlayPortal value={place.root} modalRef={containerRef}>
          <Ariakit.Dialog
            ref={containerRef}
            store={dialog}
            lang={place.lang}
            aria-label={t('imageLightbox.label')}
            backdrop={
              <Backdrop
                ref={backdropRef}
                isOpen={open}
                className={styles.backdrop}
              />
            }
            modal
            // useHotkeys waits while it is open.
            data-dmk-modal=""
            {...stack}
            hideOnEscape={(event) =>
              !isDismissing() && escape.hideOnEscape(event)
            }
            hideOnInteractOutside={() => !isDismissing()}
            onClickCapture={blockClicks}
            className={cx(
              styles.container,
              canZoom && styles.zoomable,
              themeScope?.className,
            )}
            style={themeScope?.style}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          >
            <div
              ref={open ? observeViewport : undefined}
              className={styles.viewport}
            >
              <div ref={trackRef} className={styles.track}>
                {hasMany && (
                  <Neighbor
                    className={styles.previousSlide}
                    image={toImage(images[indexFrom(-1)])}
                  />
                )}
                <div ref={stageRef} className={styles.stage}>
                  {image != null && (
                    <Image
                      ref={open ? observeImage : undefined}
                      className={styles.image}
                      src={image.src}
                      alt={imageAlt(image, shownIndex)}
                      fit="contain"
                      draggable={false}
                    />
                  )}
                  {image != null && !isEmptyNode(image.caption) && (
                    <div className={styles.caption}>{image.caption}</div>
                  )}
                </div>
                {hasMany && (
                  <Neighbor
                    className={styles.nextSlide}
                    image={toImage(images[indexFrom(1)])}
                  />
                )}
              </div>

              {hasMany && (
                <>
                  <button
                    type="button"
                    className={styles.previousButton}
                    aria-label={t('imageLightbox.previous')}
                    onClick={() => changeImage(indexFrom(-1))}
                  >
                    <IoIosArrowBack aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.nextButton}
                    aria-label={t('imageLightbox.next')}
                    onClick={() => changeImage(indexFrom(1))}
                  >
                    <IoIosArrowForward aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {showThumbnails && (
              <div
                ref={open ? observeStrip : undefined}
                className={styles.thumbnails}
                role="toolbar"
                aria-label={t('imageLightbox.thumbnails')}
              >
                {images.map((item, index) => {
                  const thumbnail = toImage(item);
                  const isCurrent = index === shownIndex;
                  return (
                    <button
                      // The same image can be in the list twice.
                      // oxlint-disable-next-line react/no-array-index-key
                      key={index}
                      type="button"
                      className={styles.thumbnail}
                      aria-label={
                        thumbnail.alt?.trim()
                          ? thumbnail.alt
                          : imageAlt({ src: thumbnail.src }, index)
                      }
                      aria-current={isCurrent ? 'true' : undefined}
                      // Only the current thumbnail is in the tab order. Arrow keys
                      // move between them.
                      tabIndex={isCurrent ? 0 : -1}
                      onClick={() => changeImage(index)}
                    >
                      <img
                        src={thumbnail.thumbnail ?? thumbnail.src}
                        alt=""
                        loading="lazy"
                        draggable={false}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {hasMany && (
              <div className={styles.counter} aria-hidden="true">
                {shownIndex + 1} / {images.length}
              </div>
            )}

            <Ariakit.DialogDismiss
              ref={closeButtonRef}
              className={styles.closeButton}
              aria-label={t('close')}
            >
              <IoIosClose aria-hidden="true" />
            </Ariakit.DialogDismiss>

            {canZoom && (
              // After the close button, so it still gets focus first when
              // there is one image.
              <div
                className={styles.zoomControls}
                role="group"
                aria-label={t('imageLightbox.zoom')}
              >
                <button
                  type="button"
                  className={styles.zoomButton}
                  aria-label={t('imageLightbox.zoomOut')}
                  // Not `disabled`, which would drop focus at fit size.
                  aria-disabled={zoomView.scale <= 1 || undefined}
                  onClick={() => zoomBy(1 / ZOOM_STEP)}
                >
                  <IoIosRemove aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.zoomLevel}
                  aria-label={t('imageLightbox.resetZoom', {
                    zoom: zoomPercent,
                  })}
                  aria-disabled={zoomView.scale <= 1 || undefined}
                  onClick={resetZoom}
                >
                  {zoomPercent}
                </button>
                <button
                  type="button"
                  className={styles.zoomButton}
                  aria-label={t('imageLightbox.zoomIn')}
                  aria-disabled={zoomView.scale >= zoomView.max || undefined}
                  onClick={() => zoomBy(ZOOM_STEP)}
                >
                  <IoIosAdd aria-hidden="true" />
                </button>
              </div>
            )}
          </Ariakit.Dialog>
        </OverlayPortal>
      )}
    </>
  );
}

// The image before or after the current one, off screen until a swipe
// brings it in. It also loads the image early.
function Neighbor({
  image,
  className,
}: {
  image: ImageLightboxImage;
  className: string;
}) {
  return (
    <div className={`${styles.stage} ${className}`} aria-hidden="true" inert>
      <Image
        className={styles.image}
        src={image.src}
        alt=""
        fit="contain"
        draggable={false}
      />
    </div>
  );
}
